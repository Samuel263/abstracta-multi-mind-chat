import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { chatStreamInputSchema } from './chat-stream';
import { prepareModelChat, saveModelChat } from './model-chat.server';
import { ProviderError, streamChatWithFallback } from './model-gateway';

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
  return error instanceof ProviderError || error instanceof Error ? error.message : 'No se pudo obtener respuesta del modelo. Inténtalo nuevamente.';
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

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: { type: 'delta'; text: string } | { type: 'done'; conversationId: string } | { type: 'error'; message: string }) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        const reply = await streamChatWithFallback({ ...prepared.model, messages: prepared.messages }, text => send({ type: 'delta', text }));
        if (!reply.trim()) throw new Error('El modelo no devolvió texto. Prueba de nuevo o elige otro modelo.');
        const conversationId = await saveModelChat(auth.db, auth.userId, parsed.data.conversationId, parsed.data.text, reply.trim());
        send({ type: 'done', conversationId });
      } catch (error) {
        send({ type: 'error', message: messageOf(error) });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Accel-Buffering': 'no',
    },
  });
}
