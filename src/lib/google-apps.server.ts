import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { decryptModelKey, encryptModelKey } from './model-credentials.server';
import { credentials, sign, token } from './google-calendar.server';
import { driveQuery, formatDoc, formatFiles, linkedDocId, type DriveFile, type GoogleDoc } from './google-files';
import { SHEETS_INSTRUCTIONS, formatSheet, linkedSheet, sheetRange, type SheetAction } from './google-sheets';
import { DOCS_INSTRUCTIONS, type DocAction } from './google-docs-action';
import { SLIDES_INSTRUCTIONS, formatPresentation, linkedPresentationId, slideRequests, type Presentation, type SlideAction } from './google-slides';

export const APPS = {
  'google-drive': { name: 'Google Drive', prefix: 'gdrive', scope: 'https://www.googleapis.com/auth/drive.readonly' },
  'google-docs': { name: 'Google Docs', prefix: 'gdocs', scope: 'https://www.googleapis.com/auth/documents' },
  'google-sheets': { name: 'Google Sheets', prefix: 'gsheets', scope: 'https://www.googleapis.com/auth/spreadsheets' },
  'google-slides': { name: 'Google Slides', prefix: 'gslides', scope: 'https://www.googleapis.com/auth/presentations' },
} as const;
export type GoogleApp = keyof typeof APPS;

const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const DOCS = 'https://docs.googleapis.com/v1/documents';
const admin = () => supabaseAdmin as unknown as SupabaseClient;
const table = () => admin().from('user_connections');
const cards = () => admin().from('calendar_card_actions');
const missing = (code?: string) => code === 'PGRST205' || code === '42P01';

async function readSecret(owner: string, app: GoogleApp): Promise<{ available: boolean; secret: string | null }> {
  const result = await table().select('secret').eq('owner_id', owner).eq('provider', app).maybeSingle();
  if (result.error) {
    if (missing(result.error.code)) return { available: false, secret: null };
    throw new Error(`No se pudo consultar la conexión con ${APPS[app].name}.`);
  }
  return { available: true, secret: (result.data as { secret: string } | null)?.secret ?? null };
}

export async function appStatus(owner: string, app: GoogleApp) {
  const stored = await readSecret(owner, app);
  return { configured: !!credentials(), available: stored.available, connected: !!stored.secret };
}

export async function appAuthUrl(owner: string, app: GoogleApp, origin: string) {
  const client = credentials();
  if (!client) throw new Error('Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor.');
  const payload = `${APPS[app].prefix}.${owner}.${Date.now() + 10 * 60_000}`;
  const query = new URLSearchParams({
    client_id: client.id, redirect_uri: `${origin}/`, response_type: 'code', scope: APPS[app].scope,
    access_type: 'offline', prompt: 'consent', state: `${payload}.${await sign(payload)}`,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

export async function finishAppAuth(owner: string, app: GoogleApp, input: { code: string; state: string; origin: string }) {
  const client = credentials();
  const { prefix, scope } = APPS[app];
  const [statePrefix, stateOwner, expires, signature] = input.state.split('.');
  if (!client || statePrefix !== prefix || stateOwner !== owner || Number(expires) < Date.now() || signature !== await sign(`${statePrefix}.${stateOwner}.${expires}`)) {
    throw new Error('La autorización venció o no es válida. Vuelve a conectar.');
  }
  const result = await token({ client_id: client.id, client_secret: client.secret, code: input.code, redirect_uri: `${input.origin}/`, grant_type: 'authorization_code' });
  if (!result.ok || !result.refresh_token) throw new Error('Google no completó la conexión. Inténtalo de nuevo.');
  const granted = result.scope?.split(' ') ?? [];
  if (!granted.includes(scope)) throw new Error(`Falta el permiso de ${APPS[app].name}. Márcalo al conectar.`);
  const saved = await table().upsert({ owner_id: owner, provider: app, secret: await encryptModelKey(result.refresh_token, owner, app), scopes: granted, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,provider' });
  if (saved.error) throw new Error(missing(saved.error.code) ? 'Falta ejecutar supabase/google_calendar.sql.' : 'No se pudo guardar la conexión.');
}

async function forget(owner: string, app: GoogleApp) {
  const result = await table().delete().eq('owner_id', owner).eq('provider', app);
  if (result.error) throw new Error(`No se pudo desconectar ${APPS[app].name}.`);
}

export async function disconnectApp(owner: string, app: GoogleApp) {
  const { secret } = await readSecret(owner, app);
  // Revocar anula todos los permisos de la app en Google: solo si no queda otro conector.
  if (secret && !(await table().select('provider').eq('owner_id', owner).neq('provider', app).limit(1).maybeSingle()).data) {
    try {
      const refresh = await decryptModelKey(secret, owner, app);
      await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: refresh }), signal: AbortSignal.timeout(5_000) });
    } catch { /* Sin efecto sobre la desconexión local. */ }
  }
  await forget(owner, app);
}

async function accessFor(owner: string, app: GoogleApp) {
  const client = credentials();
  const { secret } = await readSecret(owner, app);
  if (!client || !secret) throw new Error(`${APPS[app].name} no está conectado.`);
  const access = await token({ client_id: client.id, client_secret: client.secret, grant_type: 'refresh_token', refresh_token: await decryptModelKey(secret, owner, app) });
  if (access.error === 'invalid_grant') { await forget(owner, app); throw new Error(`La conexión venció. Vuelve a conectar ${APPS[app].name} en Plugins.`); }
  if (!access.access_token) throw new Error(`No se pudo acceder a ${APPS[app].name}.`);
  return access.access_token;
}

async function call(access: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${access}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(response.status === 404 ? 'Ese documento ya no existe o no tienes acceso.' : 'Google rechazó la solicitud.');
  return response;
}

/** Solo los formatos que se pueden leer como texto; del resto viaja la ficha. */
async function fileText(access: string, file: DriveFile) {
  const type = file.mimeType ?? '';
  const exported = type === 'application/vnd.google-apps.spreadsheet' ? 'text/csv'
    : /^application\/vnd\.google-apps\.(document|presentation)$/.test(type) ? 'text/plain' : null;
  const plain = type.startsWith('text/') || type === 'application/json';
  if (!exported && !plain) return '';
  const url = exported ? `${DRIVE}/${file.id}/export?mimeType=${encodeURIComponent(exported)}` : `${DRIVE}/${file.id}?alt=media`;
  // Un archivo que falla (p. ej. demasiado grande) no impide leer los demás.
  try { return (await (await call(access, url)).text()).slice(0, 3000); } catch { return ''; }
}

/** Archivos para el modelo, o `''` si Drive no está conectado. Nunca interrumpe el chat. */
export async function driveContext(owner: string, text: string): Promise<string> {
  try {
    if (!credentials() || !(await readSecret(owner, 'google-drive')).secret) return '';
    const access = await accessFor(owner, 'google-drive');
    const q = driveQuery(text);
    const query = new URLSearchParams({ q, pageSize: '8', fields: 'files(id,name,mimeType,modifiedTime,webViewLink)', ...(q.includes('fullText') ? {} : { orderBy: 'modifiedTime desc' }) });
    const { files = [] } = await (await call(access, `${DRIVE}?${query}`)).json() as { files?: DriveFile[] };
    return formatFiles(await Promise.all(files.map(async (file, index) => index < 5 ? { ...file, text: await fileText(access, file) } : file)));
  } catch { return formatFiles(null); }
}

export async function docsContext(owner: string, text: string): Promise<string> {
  const id = linkedDocId(text);
  try {
    if (!credentials() || !(await readSecret(owner, 'google-docs')).secret) return '';
    const access = await accessFor(owner, 'google-docs');
    const doc = id ? formatDoc(await (await call(access, `${DOCS}/${id}`)).json() as GoogleDoc) : '';
    return doc ? `${doc}\n${DOCS_INSTRUCTIONS}` : DOCS_INSTRUCTIONS;
  } catch { return formatDoc(null); }
}

export async function docTitle(owner: string, id: string) {
  const access = await accessFor(owner, 'google-docs');
  const doc = await (await call(access, `${DOCS}/${id}?fields=title`)).json() as GoogleDoc;
  return { title: doc.title ?? '(sin título)' };
}

const cardKey = (action: DocAction) => sign(`gdocs-card.${JSON.stringify(action)}`);
export type DocCard = { status: 'done' | 'cancelled' | null; url?: string | undefined };

export async function readDocCard(owner: string, messageId: string, action: DocAction): Promise<DocCard> {
  const result = await cards().select('status, action').eq('owner_id', owner).eq('message_id', messageId).eq('card_key', await cardKey(action)).maybeSingle();
  const row = result.data as { status: string; action: { url?: string } } | null;
  return { status: !row ? null : row.status === 'cancelled' ? 'cancelled' : 'done', url: row?.action.url };
}

/** Anota la tarjeta una sola vez: la clave única impide repetir la acción. */
async function claim(owner: string, messageId: string, action: DocAction | SheetAction | SlideAction, status: 'confirmed' | 'cancelled', key: string) {
  const none = { duplicate: false, release: async () => {}, link: async (_url: string) => {} };
  const message = await admin().from('messages').select('id').eq('id', messageId).eq('owner_id', owner).maybeSingle();
  if (!message.data) return none;
  const result = await cards().insert({ message_id: messageId, card_key: key, owner_id: owner, status, action });
  if (result.error && missing(result.error.code)) return none;
  if (result.error && result.error.code !== '23505') throw new Error('No se pudo registrar la acción.');
  const row = <T extends { eq: (column: string, value: string) => T }>(query: T) => query.eq('owner_id', owner).eq('message_id', messageId).eq('card_key', key);
  return {
    duplicate: !!result.error,
    release: async () => { await row(cards().delete()); },
    link: async (url: string) => { await row(cards().update({ action: { ...action, url } })); },
  };
}

export async function cancelDoc(owner: string, messageId: string, action: DocAction) {
  await claim(owner, messageId, action, 'cancelled', await cardKey(action));
}

/** Solo se llama cuando el usuario confirma la tarjeta. */
export async function applyDocAction(owner: string, action: DocAction, messageId?: string): Promise<{ status: 'done' | 'exists'; url?: string; warning?: string }> {
  const access = await accessFor(owner, 'google-docs');
  const card = messageId ? await claim(owner, messageId, action, 'confirmed', await cardKey(action)) : null;
  if (card?.duplicate) return { status: 'exists' };
  let id: string;
  let warning: string | undefined;
  try {
    id = action.action === 'append' ? action.documentId
      : (await (await call(access, DOCS, { title: action.title })).json() as { documentId: string }).documentId;
    const text = action.action === 'append' ? `\n${action.content}` : action.content;
    try {
      await call(access, `${DOCS}/${id}:batchUpdate`, { requests: [{ insertText: { endOfSegmentLocation: {}, text } }] });
    } catch (error) {
      if (action.action === 'append') throw error;
      // El documento ya existe: repetir crearía otro, así que se entrega con el aviso.
      warning = 'El documento se creó, pero quedó vacío.';
    }
  } catch (error) {
    await card?.release();
    throw error;
  }
  const url = `https://docs.google.com/document/d/${id}/edit`;
  await card?.link(url);
  return { status: 'done', url, ...(warning ? { warning } : {}) };
}

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
interface Spreadsheet { spreadsheetId?: string; properties?: { title?: string }; sheets?: { properties?: { sheetId?: number; title?: string } }[] }
const sheetInfo = async (access: string, id: string) => await (await call(access, `${SHEETS}/${id}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title)`)).json() as Spreadsheet;

export async function sheetsContext(owner: string, text: string): Promise<string> {
  const link = linkedSheet(text);
  try {
    if (!credentials() || !(await readSecret(owner, 'google-sheets')).secret) return '';
    const access = await accessFor(owner, 'google-sheets');
    if (!link) return SHEETS_INSTRUCTIONS;
    const info = await sheetInfo(access, link.id);
    const tabs = (info.sheets ?? []).map(item => item.properties ?? {});
    const sheet = (tabs.find(tab => tab.sheetId === link.gid) ?? tabs[0])?.title ?? '';
    const { values = [] } = await (await call(access, `${SHEETS}/${link.id}/values/${encodeURIComponent(sheetRange(sheet))}`)).json() as { values?: unknown[][] };
    return `${formatSheet({ id: link.id, title: info.properties?.title ?? '(sin título)', sheet, tabs: tabs.map(tab => tab.title ?? ''), rows: values })}\n${SHEETS_INSTRUCTIONS}`;
  } catch { return formatSheet(null); }
}

export async function sheetTitle(owner: string, id: string) {
  const info = await sheetInfo(await accessFor(owner, 'google-sheets'), id);
  return { title: info.properties?.title ?? '(sin título)' };
}

const sheetKey = (action: SheetAction) => sign(`gsheets-card.${JSON.stringify(action)}`);

export async function readSheetCard(owner: string, messageId: string, action: SheetAction): Promise<DocCard> {
  const result = await cards().select('status, action').eq('owner_id', owner).eq('message_id', messageId).eq('card_key', await sheetKey(action)).maybeSingle();
  const row = result.data as { status: string; action: { url?: string } } | null;
  return { status: !row ? null : row.status === 'cancelled' ? 'cancelled' : 'done', url: row?.action.url };
}

export async function cancelSheet(owner: string, messageId: string, action: SheetAction) {
  await claim(owner, messageId, action, 'cancelled', await sheetKey(action));
}

/** Solo se llama cuando el usuario confirma la tarjeta. `RAW` impide que un texto se ejecute como fórmula. */
export async function applySheetAction(owner: string, action: SheetAction, messageId?: string): Promise<{ status: 'done' | 'exists'; url?: string; warning?: string }> {
  const access = await accessFor(owner, 'google-sheets');
  const card = messageId ? await claim(owner, messageId, action, 'confirmed', await sheetKey(action)) : null;
  if (card?.duplicate) return { status: 'exists' };
  let id: string;
  let warning: string | undefined;
  try {
    id = action.action === 'append' ? action.spreadsheetId
      : (await (await call(access, SHEETS, { properties: { title: action.title } })).json() as { spreadsheetId: string }).spreadsheetId;
    try {
      const sheet = (action.action === 'append' && action.sheet) || (await sheetInfo(access, id)).sheets?.[0]?.properties?.title || '';
      await call(access, `${SHEETS}/${id}/values/${encodeURIComponent(sheetRange(sheet))}:append?valueInputOption=RAW`, { values: action.rows });
    } catch (error) {
      if (action.action === 'append') throw error;
      // La hoja ya existe: repetir crearía otra, así que se entrega con el aviso.
      warning = 'La hoja se creó, pero quedó vacía.';
    }
  } catch (error) {
    await card?.release();
    throw error;
  }
  const url = `https://docs.google.com/spreadsheets/d/${id}/edit`;
  await card?.link(url);
  return { status: 'done', url, ...(warning ? { warning } : {}) };
}

const SLIDES = 'https://slides.googleapis.com/v1/presentations';

export async function slidesContext(owner: string, text: string): Promise<string> {
  const id = linkedPresentationId(text);
  try {
    if (!credentials() || !(await readSecret(owner, 'google-slides')).secret) return '';
    const access = await accessFor(owner, 'google-slides');
    if (!id) return SLIDES_INSTRUCTIONS;
    return `${formatPresentation(await (await call(access, `${SLIDES}/${id}`)).json() as Presentation)}\n${SLIDES_INSTRUCTIONS}`;
  } catch { return formatPresentation(null); }
}

export async function presentationTitle(owner: string, id: string) {
  const access = await accessFor(owner, 'google-slides');
  const data = await (await call(access, `${SLIDES}/${id}?fields=title`)).json() as Presentation;
  return { title: data.title ?? '(sin título)' };
}

const slideKey = (action: SlideAction) => sign(`gslides-card.${JSON.stringify(action)}`);

export async function readSlideCard(owner: string, messageId: string, action: SlideAction): Promise<DocCard> {
  const result = await cards().select('status, action').eq('owner_id', owner).eq('message_id', messageId).eq('card_key', await slideKey(action)).maybeSingle();
  const row = result.data as { status: string; action: { url?: string } } | null;
  return { status: !row ? null : row.status === 'cancelled' ? 'cancelled' : 'done', url: row?.action.url };
}

export async function cancelSlide(owner: string, messageId: string, action: SlideAction) {
  await claim(owner, messageId, action, 'cancelled', await slideKey(action));
}

/** Solo se llama cuando el usuario confirma la tarjeta. */
export async function applySlideAction(owner: string, action: SlideAction, messageId?: string): Promise<{ status: 'done' | 'exists'; url?: string; warning?: string }> {
  const access = await accessFor(owner, 'google-slides');
  const card = messageId ? await claim(owner, messageId, action, 'confirmed', await slideKey(action)) : null;
  if (card?.duplicate) return { status: 'exists' };
  let id: string;
  let warning: string | undefined;
  try {
    let blank: string | undefined;
    if (action.action === 'append') id = action.presentationId;
    else {
      const created = await (await call(access, SLIDES, { title: action.title })).json() as Presentation;
      id = created.presentationId!;
      // Google crea la presentación con una portada vacía: se reemplaza por las diapositivas pedidas.
      blank = created.slides?.[0]?.objectId;
    }
    try {
      const requests = [...slideRequests(action.slides, Date.now().toString(36)), ...(blank ? [{ deleteObject: { objectId: blank } }] : [])];
      await call(access, `${SLIDES}/${id}:batchUpdate`, { requests });
    } catch (error) {
      if (action.action === 'append') throw error;
      // La presentación ya existe: repetir crearía otra, así que se entrega con el aviso.
      warning = 'La presentación se creó, pero quedó vacía.';
    }
  } catch (error) {
    await card?.release();
    throw error;
  }
  const url = `https://docs.google.com/presentation/d/${id}/edit`;
  await card?.link(url);
  return { status: 'done', url, ...(warning ? { warning } : {}) };
}
