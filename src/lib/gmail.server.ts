import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { decryptModelKey, encryptModelKey } from './model-credentials.server';
import { credentials, sign, token } from './google-calendar.server';
import { formatEmails, header, rawEmail, type GmailMessage } from './gmail';
import { GMAIL_INSTRUCTIONS, type EmailAction, type EmailMode } from './gmail-action';

const PROVIDER = 'gmail';
const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.compose'];
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const STATE_MS = 10 * 60_000;
// Mismas tablas que Calendar (supabase/google_calendar.sql): no hace falta cambiar la base.
const admin = () => supabaseAdmin as unknown as SupabaseClient;
const table = () => admin().from('user_connections');
const cards = () => admin().from('calendar_card_actions');
const missing = (code?: string) => code === 'PGRST205' || code === '42P01';

async function readSecret(owner: string): Promise<{ available: boolean; secret: string | null }> {
  const result = await table().select('secret').eq('owner_id', owner).eq('provider', PROVIDER).maybeSingle();
  if (result.error) {
    if (missing(result.error.code)) return { available: false, secret: null };
    throw new Error('No se pudo consultar la conexión con Gmail.');
  }
  return { available: true, secret: (result.data as { secret: string } | null)?.secret ?? null };
}

export async function gmailStatus(owner: string) {
  const stored = await readSecret(owner);
  return { configured: !!credentials(), available: stored.available, connected: !!stored.secret };
}

export async function gmailAuthUrl(owner: string, origin: string) {
  const app = credentials();
  if (!app) throw new Error('Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor.');
  const payload = `gmail.${owner}.${Date.now() + STATE_MS}`;
  const query = new URLSearchParams({
    client_id: app.id, redirect_uri: `${origin}/`, response_type: 'code', scope: SCOPES.join(' '),
    access_type: 'offline', prompt: 'consent', state: `${payload}.${await sign(payload)}`,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

export async function finishGmailAuth(owner: string, input: { code: string; state: string; origin: string }) {
  const app = credentials();
  const [prefix, stateOwner, expires, signature] = input.state.split('.');
  if (!app || prefix !== 'gmail' || stateOwner !== owner || Number(expires) < Date.now() || signature !== await sign(`${prefix}.${stateOwner}.${expires}`)) {
    throw new Error('La autorización venció o no es válida. Vuelve a conectar.');
  }
  const result = await token({ client_id: app.id, client_secret: app.secret, code: input.code, redirect_uri: `${input.origin}/`, grant_type: 'authorization_code' });
  if (!result.ok || !result.refresh_token) throw new Error('Google no completó la conexión. Inténtalo de nuevo.');
  const granted = result.scope?.split(' ') ?? [];
  if (!SCOPES.every(scope => granted.includes(scope))) throw new Error('Faltan permisos de Gmail. Márcalos todos al conectar.');
  const saved = await table().upsert({ owner_id: owner, provider: PROVIDER, secret: await encryptModelKey(result.refresh_token, owner, PROVIDER), scopes: granted, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,provider' });
  if (saved.error) throw new Error(missing(saved.error.code) ? 'Falta ejecutar supabase/google_calendar.sql.' : 'No se pudo guardar la conexión.');
}

async function forget(owner: string) {
  const result = await table().delete().eq('owner_id', owner).eq('provider', PROVIDER);
  if (result.error) throw new Error('No se pudo desconectar Gmail.');
}

export async function disconnectGmail(owner: string) {
  const { secret } = await readSecret(owner);
  // Revocar anula todos los permisos de la app en Google: con otro conector activo solo se borra el token.
  if (secret && !(await table().select('provider').eq('owner_id', owner).neq('provider', PROVIDER).not('provider', 'like', 'mcp:%').limit(1).maybeSingle()).data) {
    try {
      const refresh = await decryptModelKey(secret, owner, PROVIDER);
      await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: refresh }), signal: AbortSignal.timeout(5_000) });
    } catch { /* Sin efecto sobre la desconexión local. */ }
  }
  await forget(owner);
}

async function accessFor(owner: string) {
  const app = credentials();
  const { secret } = await readSecret(owner);
  if (!app || !secret) throw new Error('Gmail no está conectado.');
  const access = await token({ client_id: app.id, client_secret: app.secret, grant_type: 'refresh_token', refresh_token: await decryptModelKey(secret, owner, PROVIDER) });
  if (access.error === 'invalid_grant') { await forget(owner); throw new Error('La conexión venció. Vuelve a conectar Gmail en Plugins.'); }
  if (!access.access_token) throw new Error('No se pudo acceder a Gmail.');
  return access.access_token;
}

async function call<T>(access: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${access}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(response.status === 404 ? 'Ese correo ya no existe.' : 'Gmail rechazó la solicitud.');
  return await response.json() as T;
}

/** Correos para el modelo, o `''` si Gmail no está conectado. Nunca interrumpe el chat. */
export async function gmailContext(owner: string, text: string): Promise<string> {
  try {
    if (!credentials() || !(await readSecret(owner)).secret) return '';
    const access = await accessFor(owner);
    // Si se nombra una dirección se buscan sus correos; si no, lo último de la bandeja.
    const person = /[\w.+-]+@[\w-]+(\.[\w-]+)+/.exec(text)?.[0];
    const query = new URLSearchParams({ maxResults: '10', q: person ? `from:${person} OR to:${person}` : 'in:inbox' });
    const list = await call<{ messages?: { id: string }[] }>(access, `/messages?${query}`);
    const messages = await Promise.all((list.messages ?? []).map(item => call<GmailMessage>(access, `/messages/${item.id}?format=full`)));
    return `${formatEmails(messages)}\n${GMAIL_INSTRUCTIONS}`;
  } catch { return formatEmails(null); }
}

const cardKey = (action: EmailAction) => sign(`gmail-card.${JSON.stringify(action)}`);
export type EmailCardStatus = 'sent' | 'drafted' | 'cancelled' | null;

export async function readEmailCard(owner: string, messageId: string, action: EmailAction): Promise<{ status: EmailCardStatus }> {
  const result = await cards().select('status, action').eq('owner_id', owner).eq('message_id', messageId).eq('card_key', await cardKey(action)).maybeSingle();
  const row = result.data as { status: string; action: { mode?: EmailMode } } | null;
  return { status: !row ? null : row.status === 'cancelled' ? 'cancelled' : row.action.mode === 'draft' ? 'drafted' : 'sent' };
}

/** Anota la tarjeta una sola vez. `duplicate` significa que ya se había resuelto. */
async function claim(owner: string, messageId: string, action: EmailAction, status: 'confirmed' | 'cancelled', mode?: EmailMode) {
  const message = await admin().from('messages').select('id').eq('id', messageId).eq('owner_id', owner).maybeSingle();
  if (!message.data) return { duplicate: false, release: async () => undefined };
  const key = await cardKey(action);
  const result = await cards().insert({ message_id: messageId, card_key: key, owner_id: owner, status, action: { ...action, ...(mode ? { mode } : {}) } });
  if (result.error && result.error.code !== '23505' && !missing(result.error.code)) throw new Error('No se pudo registrar la acción.');
  return {
    duplicate: result.error?.code === '23505',
    release: async () => { await cards().delete().eq('owner_id', owner).eq('message_id', messageId).eq('card_key', key); },
  };
}

export async function cancelEmail(owner: string, messageId: string, action: EmailAction) {
  await claim(owner, messageId, action, 'cancelled');
}

/** Solo se llama cuando el usuario confirma la tarjeta. */
export async function applyEmailAction(owner: string, action: EmailAction, mode: EmailMode, messageId?: string): Promise<{ status: 'sent' | 'drafted' | 'exists' }> {
  const access = await accessFor(owner);
  let threadId: string | undefined;
  let reply: { messageId: string; references: string } | undefined;
  if (action.replyTo) {
    const original = await call<GmailMessage>(access, `/messages/${action.replyTo}?format=metadata&metadataHeaders=Message-ID&metadataHeaders=References`);
    threadId = original.threadId;
    reply = { messageId: header(original.payload, 'Message-ID'), references: header(original.payload, 'References') };
  }
  const message = { raw: rawEmail(action, reply), ...(threadId ? { threadId } : {}) };
  // Se reserva antes de enviar: dos pestañas o una recarga no mandan el correo dos veces.
  const card = messageId ? await claim(owner, messageId, action, 'confirmed', mode) : null;
  if (card?.duplicate) return { status: 'exists' };
  try {
    if (mode === 'send') await call(access, '/messages/send', message);
    else await call(access, '/drafts', { message });
  } catch (error) {
    await card?.release();
    throw error;
  }
  return { status: mode === 'send' ? 'sent' : 'drafted' };
}
