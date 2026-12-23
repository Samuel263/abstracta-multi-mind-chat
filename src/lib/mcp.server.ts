import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { decryptModelKey, encryptModelKey } from './model-credentials.server';
import { sign } from './google-calendar.server';
import { MAX_SERVERS, formatTools, type McpCall, type McpServerView, type McpTool, type NewServer } from './mcp';
import { callMcpTool, listMcpTools } from './mcp-client';

// Cada servidor es una fila de `user_connections` (proveedor `mcp:<id>`): no hace falta cambiar la base.
const admin = () => supabaseAdmin as unknown as SupabaseClient;
const table = () => admin().from('user_connections');
const cards = () => admin().from('calendar_card_actions');
const missing = (code?: string) => code === 'PGRST205' || code === '42P01';
interface Stored { name: string; url: string; token?: string | undefined; tools: McpTool[] }

async function readServers(owner: string): Promise<{ available: boolean; servers: (Stored & { id: string; enabled: boolean })[] }> {
  const result = await table().select('provider, secret, scopes').eq('owner_id', owner).like('provider', 'mcp:%');
  if (result.error) {
    if (missing(result.error.code)) return { available: false, servers: [] };
    throw new Error('No se pudieron consultar tus servidores MCP.');
  }
  const rows = (result.data ?? []) as { provider: string; secret: string; scopes: string[] | null }[];
  const servers = await Promise.all(rows.map(async row => ({
    ...JSON.parse(await decryptModelKey(row.secret, owner, row.provider)) as Stored,
    id: row.provider.slice(4), enabled: !row.scopes?.includes('off'),
  })));
  return { available: true, servers: servers.sort((a, b) => a.name.localeCompare(b.name)) };
}

/** El token nunca vuelve al navegador. */
export async function mcpServers(owner: string): Promise<{ available: boolean; servers: McpServerView[] }> {
  const { available, servers } = await readServers(owner);
  return { available, servers: servers.map(({ token: _token, ...server }) => ({ ...server, tools: server.tools.map(tool => tool.name) })) };
}

export async function addMcpServer(owner: string, input: NewServer) {
  const { available, servers } = await readServers(owner);
  if (!available) throw new Error('Falta ejecutar supabase/google_calendar.sql en Supabase.');
  if (servers.length >= MAX_SERVERS) throw new Error(`Puedes conectar hasta ${MAX_SERVERS} servidores.`);
  let tools: McpTool[];
  try { tools = await listMcpTools(input); }
  catch { throw new Error('No se pudo conectar. Revisa la URL y el token (no se admite inicio de sesión OAuth).'); }
  const provider = `mcp:${crypto.randomUUID()}`;
  const stored: Stored = { name: input.name, url: input.url, token: input.token, tools };
  const saved = await table().insert({ owner_id: owner, provider, secret: await encryptModelKey(JSON.stringify(stored), owner, provider), scopes: [] });
  if (saved.error) throw new Error('No se pudo guardar el servidor.');
}

export async function setMcpServer(owner: string, id: string, enabled: boolean) {
  const result = await table().update({ scopes: enabled ? [] : ['off'] }).eq('owner_id', owner).eq('provider', `mcp:${id}`);
  if (result.error) throw new Error('No se pudo cambiar el servidor.');
}

export async function removeMcpServer(owner: string, id: string) {
  const result = await table().delete().eq('owner_id', owner).eq('provider', `mcp:${id}`);
  if (result.error) throw new Error('No se pudo quitar el servidor.');
}

/** Herramientas para el modelo. Se guardan al conectar; nunca interrumpe el chat. */
export async function mcpContext(owner: string) {
  try { return formatTools((await readServers(owner)).servers); }
  catch { return ''; }
}

const cardKey = (call: McpCall) => sign(`mcp-card.${JSON.stringify(call)}`);
export interface McpResult { isError: boolean; text: string }
export type McpCard = { status: 'done' | 'cancelled' | null; result?: McpResult | undefined };

export async function readMcpCard(owner: string, messageId: string, call: McpCall): Promise<McpCard> {
  const found = await cards().select('status, action').eq('owner_id', owner).eq('message_id', messageId).eq('card_key', await cardKey(call)).maybeSingle();
  const row = found.data as { status: string; action: { result?: McpResult } } | null;
  return { status: !row ? null : row.status === 'cancelled' ? 'cancelled' : 'done', result: row?.action.result };
}

/** Reserva la tarjeta antes de ejecutar: la clave única impide repetir la llamada. */
async function claim(owner: string, messageId: string, call: McpCall, status: 'confirmed' | 'cancelled') {
  const message = await admin().from('messages').select('id').eq('id', messageId).eq('owner_id', owner).maybeSingle();
  if (!message.data) return null;
  const key = await cardKey(call);
  const inserted = await cards().insert({ message_id: messageId, card_key: key, owner_id: owner, status, action: call });
  if (inserted.error && missing(inserted.error.code)) return null;
  if (inserted.error && inserted.error.code !== '23505') throw new Error('No se pudo registrar la acción.');
  return { key, duplicate: !!inserted.error };
}

export async function cancelMcpCall(owner: string, messageId: string, call: McpCall) {
  await claim(owner, messageId, call, 'cancelled');
}

/** Solo se llama cuando el usuario confirma la tarjeta. No se libera al fallar: la herramienta pudo ejecutarse. */
export async function runMcpCall(owner: string, call: McpCall, messageId?: string): Promise<McpResult> {
  const server = (await readServers(owner)).servers.find(item => item.id === call.server);
  if (!server?.enabled || !server.tools.some(tool => tool.name === call.tool)) throw new Error('Esa herramienta ya no está disponible.');
  const card = messageId ? await claim(owner, messageId, call, 'confirmed') : null;
  if (card?.duplicate) throw new Error('Esta llamada ya se había ejecutado.');
  let result: McpResult;
  try { result = await callMcpTool(server, call.tool, call.arguments); }
  catch { result = { isError: true, text: 'El servidor no respondió correctamente. La acción podría haberse ejecutado: revísalo antes de repetirla.' }; }
  if (card && messageId) await cards().update({ action: { ...call, result } }).eq('owner_id', owner).eq('message_id', messageId).eq('card_key', card.key);
  return result;
}
