import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { decryptModelKey, encryptModelKey } from './model-credentials.server';
import { formatEvents, type CalendarEvent } from './google-calendar';

const PROVIDER = 'google-calendar';
const SCOPE = 'https://www.googleapis.com/auth/calendar.events.readonly';
const STATE_MS = 10 * 60_000;
// `user_connections` se crea con supabase/google_calendar.sql; los tipos generados no la incluyen.
const table = () => (supabaseAdmin as unknown as SupabaseClient).from('user_connections');
const missing = (code?: string) => code === 'PGRST205' || code === '42P01';

function credentials() {
  const id = process.env['GOOGLE_CLIENT_ID'];
  const secret = process.env['GOOGLE_CLIENT_SECRET'];
  return id && secret ? { id, secret } : null;
}

async function sign(value: string) {
  const secret = process.env['MODEL_CREDENTIAL_SECRET'];
  if (!secret) throw new Error('No se pudo acceder al almacenamiento seguro.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)));
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readSecret(owner: string): Promise<{ available: boolean; secret: string | null }> {
  const result = await table().select('secret').eq('owner_id', owner).eq('provider', PROVIDER).maybeSingle();
  if (result.error) {
    if (missing(result.error.code)) return { available: false, secret: null };
    throw new Error('No se pudo consultar la conexión con Google Calendar.');
  }
  return { available: true, secret: (result.data as { secret: string } | null)?.secret ?? null };
}

async function token(body: Record<string, string>) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body), signal: AbortSignal.timeout(10_000),
  });
  const data = await response.json().catch(() => ({})) as { access_token?: string; refresh_token?: string; scope?: string; error?: string };
  return { ok: response.ok, ...data };
}

export async function calendarStatus(owner: string) {
  const stored = await readSecret(owner);
  return { configured: !!credentials(), available: stored.available, connected: !!stored.secret };
}

/** El `state` firmado ata la autorización al usuario que la pidió. */
export async function calendarAuthUrl(owner: string, origin: string) {
  const app = credentials();
  if (!app) throw new Error('Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor.');
  const payload = `gcal.${owner}.${Date.now() + STATE_MS}`;
  const query = new URLSearchParams({
    client_id: app.id, redirect_uri: `${origin}/`, response_type: 'code', scope: SCOPE,
    access_type: 'offline', prompt: 'consent', state: `${payload}.${await sign(payload)}`,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

export async function finishCalendarAuth(owner: string, input: { code: string; state: string; origin: string }) {
  const app = credentials();
  const [prefix, stateOwner, expires, signature] = input.state.split('.');
  if (!app || prefix !== 'gcal' || stateOwner !== owner || Number(expires) < Date.now() || signature !== await sign(`${prefix}.${stateOwner}.${expires}`)) {
    throw new Error('La autorización venció o no es válida. Vuelve a conectar.');
  }
  const result = await token({ client_id: app.id, client_secret: app.secret, code: input.code, redirect_uri: `${input.origin}/`, grant_type: 'authorization_code' });
  if (!result.ok || !result.refresh_token) throw new Error('Google no completó la conexión. Inténtalo de nuevo.');
  if (!result.scope?.split(' ').includes(SCOPE)) throw new Error('Falta el permiso para ver tu calendario. Márcalo al conectar.');
  const saved = await table().upsert({ owner_id: owner, provider: PROVIDER, secret: await encryptModelKey(result.refresh_token, owner, PROVIDER) }, { onConflict: 'owner_id,provider' });
  if (saved.error) throw new Error(missing(saved.error.code) ? 'Falta ejecutar supabase/google_calendar.sql.' : 'No se pudo guardar la conexión.');
}

async function forget(owner: string) {
  const result = await table().delete().eq('owner_id', owner).eq('provider', PROVIDER);
  if (result.error) throw new Error('No se pudo desconectar Google Calendar.');
}

export async function disconnectCalendar(owner: string) {
  const { secret } = await readSecret(owner);
  if (secret) {
    // Revocar en Google es cortesía: el token se borra igual si falla.
    try {
      const refresh = await decryptModelKey(secret, owner, PROVIDER);
      await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: refresh }), signal: AbortSignal.timeout(5_000) });
    } catch { /* Sin efecto sobre la desconexión local. */ }
  }
  await forget(owner);
}

/** Agenda para el modelo, o `''` si no hay calendario conectado. Nunca interrumpe el chat. */
export async function calendarContext(owner: string, timeZone: string, now = new Date()): Promise<string> {
  try {
    const app = credentials();
    if (!app) return '';
    const { secret } = await readSecret(owner);
    if (!secret) return '';
    const access = await token({ client_id: app.id, client_secret: app.secret, grant_type: 'refresh_token', refresh_token: await decryptModelKey(secret, owner, PROVIDER) });
    if (access.error === 'invalid_grant') { await forget(owner); return formatEvents(null, timeZone, now); }
    if (!access.access_token) return formatEvents(null, timeZone, now);
    const query = new URLSearchParams({
      timeMin: new Date(now.getTime() - 86_400_000).toISOString(), timeMax: new Date(now.getTime() + 30 * 86_400_000).toISOString(),
      singleEvents: 'true', orderBy: 'startTime', maxResults: '60', timeZone,
    });
    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${query}`, { headers: { Authorization: `Bearer ${access.access_token}` }, signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return formatEvents(null, timeZone, now);
    return formatEvents(((await response.json()) as { items?: CalendarEvent[] }).items ?? [], timeZone, now);
  } catch { return formatEvents(null, timeZone, now); }
}
