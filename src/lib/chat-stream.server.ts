import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { chatStreamInputSchema } from './chat-stream';
import { DATASETS } from './datasets';
import { mentionsMail } from './gmail';
import { mentionsGrokipedia } from './grokipedia';
import { mentionsDocs, mentionsDrive } from './google-files';
import { mentionsSheets } from './google-sheets';
import { mentionsSlides } from './google-slides';
import { mentionsWikipedia } from './wikipedia';
import { appendToReply, prepareModelChat, saveModelChat } from './model-chat.server';
import { stripActions, trimAfterActions, withLinks } from './plugin-actions';
import { ProviderError } from './model-gateway';
import { streamWithFailover } from './model-failover';

async function authenticate(request: Request): Promise<{ db: SupabaseClient; userId: string } | null> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token || token.split('.').length !== 3) return null;
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('El servicio de autenticación no está disponible.');
  const db = createClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  }) as SupabaseClient;
  const { data, error } = await db.auth.getClaims(token);
  if (error || !data?.claims.sub) return null;
  return { db, userId: data.claims.sub };
}

function messageOf(error: unknown) {
  const text = error instanceof ProviderError || error instanceof Error ? error.message : 'No se pudo obtener respuesta del modelo. Inténtalo nuevamente.';
  return text.slice(0, 500);
}

export async function handleChatStream(request: Request): Promise<Response> {
  let input: unknown;
  try { input = await request.json(); }
  catch { return Response.json({ error: 'La solicitud no es válida.' }, { status: 400 }); }
  const parsed = chatStreamInputSchema.safeParse(input);
  if (!parsed.success) return Response.json({ error: 'Revisa el mensaje y el modelo seleccionado.' }, { status: 400 });
  const auth = await authenticate(request);
  if (!auth) return Response.json({ error: 'Tu sesión expiró. Vuelve a iniciar sesión.' }, { status: 401 });

  let prepared: Awaited<ReturnType<typeof prepareModelChat>>;
  try { prepared = await prepareModelChat(auth.db, auth.userId, parsed.data); }
  catch (error) { return Response.json({ error: messageOf(error) }, { status: 400 }); }

  // La agenda viaja solo al modelo: lo que se guarda es el mensaje original.
  const last = prepared.messages.at(-1);
  // Se decide antes de añadir la agenda, para mirar solo lo que se escribió en el chat.
  const mail = parsed.data.gmail && mentionsMail(prepared.messages.slice(-4).map(message => message.content));
  const recent = prepared.messages.slice(-4).map(message => message.content);
  const drive = parsed.data.drive && mentionsDrive(recent);
  const docs = parsed.data.docs && mentionsDocs(recent);
  const sheets = parsed.data.sheets && mentionsSheets(recent);
  const slides = parsed.data.slides && mentionsSlides(recent);
  // También vale la respuesta a «¿sobre qué tema?» tras pedir Grokipedia.
  const asked = prepared.messages.filter(message => message.role === 'user').slice(-2).map(message => message.content);
  const grok = parsed.data.grokipedia && asked.some(mentionsGrokipedia);
  const wiki = parsed.data.wikipedia && asked.some(mentionsWikipedia);
  const datasets = (parsed.data.datasets ?? []).filter(id => asked.some(text => DATASETS[id].mention.test(text)));
  if (parsed.data.calendar && last) {
    const { calendarContext } = await import('./google-calendar.server');
    const agenda = await calendarContext(auth.userId, parsed.data.timeZone ?? 'UTC');
    if (agenda) prepared.messages[prepared.messages.length - 1] = { ...last, content: `${agenda}\n\n${last.content}` };
  }

  const current = prepared.messages.at(-1);
  if (mail && current && last) {
    const { gmailContext } = await import('./gmail.server');
    const emails = await gmailContext(auth.userId, last.content);
    if (emails) prepared.messages[prepared.messages.length - 1] = { ...current, content: `${emails}\n\n${current.content}` };
  }

  if ((drive || docs || sheets || slides) && last) {
    const { driveContext, docsContext, sheetsContext, slidesContext } = await import('./google-apps.server');
    const blocks = await Promise.all([drive ? driveContext(auth.userId, last.content) : '', docs ? docsContext(auth.userId, last.content) : '', sheets ? sheetsContext(auth.userId, last.content) : '', slides ? slidesContext(auth.userId, last.content) : '']);
    const files = blocks.filter(Boolean).join('\n\n');
    const message = prepared.messages.at(-1)!;
    if (files) prepared.messages[prepared.messages.length - 1] = { ...message, content: `${files}\n\n${message.content}` };
  }

  const newest = prepared.messages.at(-1);
  if (grok && newest && last) {
    const { grokipediaContext } = await import('./grokipedia.server');
    const articles = await grokipediaContext(last.content);
    if (articles) prepared.messages[prepared.messages.length - 1] = { ...newest, content: `${articles}\n\n${newest.content}` };
  }

  const latest = prepared.messages.at(-1);
  if (wiki && latest && last) {
    const { wikipediaContext } = await import('./wikipedia.server');
    const articles = await wikipediaContext(last.content);
    if (articles) prepared.messages[prepared.messages.length - 1] = { ...latest, content: `${articles}\n\n${latest.content}` };
  }

  for (const id of datasets) {
    const current = prepared.messages.at(-1);
    if (!current || !last) break;
    const { datasetContext } = await import('./datasets.server');
    const entries = await datasetContext(id, last.content);
    if (entries) prepared.messages[prepared.messages.length - 1] = { ...current, content: `${entries}\n\n${current.content}` };
  }

  const encoder = new TextEncoder();
  let cancelled = false;
  request.signal?.addEventListener('abort', () => { cancelled = true; });
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: { type: 'delta'; text: string } | { type: 'reset' } | { type: 'thinking'; text: string } | { type: 'search'; query: string | null } | { type: 'switch'; from: string; to: string; reason: string } | { type: 'done'; conversationId: string } | { type: 'error'; message: string }) => {
        if (cancelled) return;
        try { controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)); } catch { cancelled = true; }
      };
      const startedAt = Date.now();
      let thinking = '';
      let seconds = 0;
      try {
        const { resume } = parsed.data;
        const answer = await streamWithFailover({
          primary: prepared.primary, fallbacks: parsed.data.failover === false ? [] : prepared.fallbacks.filter(model => !parsed.data.skipFallback?.includes(model.id)), messages: prepared.messages, web: parsed.data.web, reasoning: parsed.data.reasoning,
          events: { onThinking: text => { thinking += text; send({ type: 'thinking', text }); }, onSearch: query => send({ type: 'search', query }), onDelta: text => { if (cancelled) throw new Error('Generación detenida.'); if (thinking && !seconds) seconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000)); send({ type: 'delta', text }); }, onReset: () => { thinking = ''; seconds = 0; send({ type: 'reset' }); }, onSwitch: info => send({ type: 'switch', ...info }), isCancelled: () => cancelled },
        }).catch((failure: unknown) => {
          // La acción ya se decidió: aunque el modelo falle, el mensaje se cierra.
          if (!resume || cancelled) throw failure;
          send({ type: 'reset' });
          send({ type: 'delta', text: resume.fallback });
          return { reply: resume.fallback };
        });
        const reply = resume ? withLinks(stripActions(answer.reply) || resume.fallback, resume.links) : trimAfterActions(answer.reply);
        // Detenida por el usuario: no se guarda nada.
        if (cancelled) return;
        // Incógnito: se responde sin escribir en la base; el id es desechable.
        let conversationId: string;
        if (parsed.data.temporary) conversationId = crypto.randomUUID();
        else if (resume) {
          if (!parsed.data.conversationId || !resume.messageId) throw new Error('No se encontró el mensaje que esperaba tu respuesta.');
          conversationId = parsed.data.conversationId;
          await appendToReply(auth.db, auth.userId, conversationId, resume.messageId, reply);
        } else conversationId = await saveModelChat(auth.db, auth.userId, parsed.data.conversationId, parsed.data.text, reply, { thinking, seconds });
        send({ type: 'done', conversationId });
      } catch (error) {
        send({ type: 'error', message: messageOf(error) });
      } finally {
        if (!cancelled) controller.close();
      }
    },
    cancel() { cancelled = true; },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Accel-Buffering': 'no',
    },
  });
}
