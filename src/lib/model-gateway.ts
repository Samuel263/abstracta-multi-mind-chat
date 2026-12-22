import { parseContent } from './attachments';
import { PROVIDERS, candidateProviders, normalizeModels, type ModelOption, type ProviderId } from './model-providers';

/**
 * Cliente de proveedores de IA. Solo se usa desde funciones de servidor autenticadas.
 * La API key se recibe por petición, no se registra y se elimina de cualquier mensaje de error.
 */
export class ProviderError extends Error {
  constructor(message: string, readonly kind: 'auth' | 'network' | 'other', readonly status?: number) { super(message); }
}
type Fetch = typeof fetch;
export interface ChatTurn { role: 'user' | 'assistant'; content: string }

const LIST_TIMEOUT_MS = 15_000;
const CHAT_TIMEOUT_MS = 120_000;

function scrub(text: string, key: string) { return key ? text.split(key).join('•••') : text; }

function describeFailure(status: number, body: unknown, key: string) {
  const first = Array.isArray(body) ? body[0] : body;
  const record = first && typeof first === 'object' ? first as Record<string, unknown> : {};
  const nested = record['error'];
  const raw = typeof nested === 'string' ? nested
    : nested && typeof nested === 'object' && typeof (nested as Record<string, unknown>)['message'] === 'string' ? String((nested as Record<string, unknown>)['message'])
    : typeof record['message'] === 'string' ? String(record['message']) : '';
  // OpenRouter responde "Provider returned error"; el motivo real viene en `metadata`.
  const meta = nested && typeof nested === 'object' ? (nested as { metadata?: { raw?: unknown; provider_name?: unknown } }).metadata : undefined;
  const cause = meta?.raw === undefined ? '' : typeof meta.raw === 'string' ? meta.raw : JSON.stringify(meta.raw);
  const source = typeof meta?.provider_name === 'string' ? `${meta.provider_name}: ` : '';
  const detail = scrub(cause ? `${source}${cause}` : raw, key).slice(0, 220);
  return detail ? `El proveedor respondió con un error (${status}): ${detail}` : `El proveedor respondió con un error (${status}).`;
}

async function call(f: Fetch, url: string, init: RequestInit, key: string, timeoutMs: number, provider: ProviderId): Promise<unknown> {
  let response: Response;
  try { response = await f(url, { ...init, signal: AbortSignal.timeout(timeoutMs) }); }
  catch { throw new ProviderError('No pudimos conectar con el proveedor. Revisa tu conexión e inténtalo de nuevo.', 'network'); }
  const text = await response.text();
  let body: unknown;
  try { body = JSON.parse(text); } catch { body = undefined; }
  if (!response.ok) {
    // Google responde 400 (no 401) cuando la clave no es válida.
    const googleBadKey = provider === 'google' && response.status === 400 && /api key/i.test(text);
    const auth = response.status === 401 || response.status === 403 || googleBadKey;
    throw new ProviderError(describeFailure(response.status, body, key), auth ? 'auth' : 'other', response.status);
  }
  return body;
}

function authHeaders(provider: ProviderId, key: string, forList: boolean): Record<string, string> {
  if (provider === 'anthropic') return { 'x-api-key': key, 'anthropic-version': '2023-06-01' };
  if (provider === 'google' && forList) return { 'x-goog-api-key': key };
  return { Authorization: `Bearer ${key}` };
}

export async function listModels(provider: ProviderId, key: string, f: Fetch = fetch): Promise<ModelOption[]> {
  const info = PROVIDERS[provider];
  const headers = authHeaders(provider, key, true);
  // Algunos proveedores (OpenRouter) listan modelos sin clave: validamos con una ruta autenticada.
  if (info.validatePath) await call(f, `${info.base}${info.validatePath}`, { headers }, key, LIST_TIMEOUT_MS, provider);
  const url = provider === 'anthropic' ? `${info.base}/models?limit=1000`
    : provider === 'google' ? `${info.listBase}/models?pageSize=1000`
    : `${info.base}/models`;
  const models = normalizeModels(provider, await call(f, url, { headers }, key, LIST_TIMEOUT_MS, provider));
  if (!models.length) throw new ProviderError('El proveedor aceptó la clave, pero no devolvió modelos de chat disponibles para ella.', 'other');
  return models;
}

/** Detecta el proveedor por el formato de la clave y, si es ambiguo, probando los candidatos en paralelo. */
export async function detectProvider(rawKey: string, f: Fetch = fetch): Promise<{ provider: ProviderId; models: ModelOption[] }> {
  const key = rawKey.trim();
  const candidates = candidateProviders(key);
  const results = await Promise.allSettled(candidates.map(provider => listModels(provider, key, f)));
  for (let index = 0; index < candidates.length; index += 1) {
    const result = results[index];
    if (result?.status === 'fulfilled') return { provider: candidates[index]!, models: result.value };
  }
  const errors = results.flatMap(result => result.status === 'rejected' && result.reason instanceof ProviderError ? [result.reason] : []);
  const network = errors.find(error => error.kind === 'network');
  if (network) throw network;
  if (candidates.length === 1) {
    const label = PROVIDERS[candidates[0]!].label;
    const only = errors[0];
    if (only?.kind === 'auth') throw new ProviderError(`${label} no aceptó esta API key. Revisa que esté completa y activa.`, 'auth', only.status);
    if (only) throw only;
  }
  throw new ProviderError('No reconocimos esta API key en ninguno de los proveedores compatibles. Revisa que esté completa y activa.', 'auth');
}

/** Anthropic exige empezar por `user` y alternar roles: unimos turnos consecutivos del mismo rol. */
export function alternateTurns(turns: ChatTurn[]): ChatTurn[] {
  const merged: ChatTurn[] = [];
  for (const turn of turns) {
    const last = merged[merged.length - 1];
    if (last && last.role === turn.role) last.content = `${last.content}\n\n${turn.content}`;
    else merged.push({ ...turn });
  }
  while (merged[0]?.role === 'assistant') merged.shift();
  return merged;
}

/** Convierte las marcas de imagen de un turno al formato multimodal de cada API. */
export function wireTurns(turns: ChatTurn[], anthropic: boolean) {
  return turns.map(turn => {
    const { text, images } = parseContent(turn.content);
    if (turn.role !== 'user' || !images.length) return turn;
    const parts = images.map(url => {
      if (!anthropic) return { type: 'image_url', image_url: { url } };
      const [head = '', data = ''] = url.split(',');
      return { type: 'image', source: { type: 'base64', media_type: head.slice(5, head.indexOf(';')), data } };
    });
    return { role: turn.role, content: !text ? parts : anthropic ? [...parts, { type: 'text', text }] : [{ type: 'text', text }, ...parts] };
  });
}

function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map(part => part && typeof part === 'object' && typeof (part as Record<string, unknown>)['text'] === 'string' ? String((part as Record<string, unknown>)['text']) : '').join('');
  return '';
}

export async function completeChat(input: { provider: ProviderId; modelId: string; apiKey: string; messages: ChatTurn[] }, f: Fetch = fetch): Promise<string> {
  const { provider, modelId, apiKey } = input;
  const info = PROVIDERS[provider];
  const headers = { 'Content-Type': 'application/json', ...authHeaders(provider, apiKey, false) };
  if (info.chat === 'anthropic') {
    const body = await call(f, `${info.base}/messages`, { method: 'POST', headers, body: JSON.stringify({ model: modelId, max_tokens: 4096, messages: wireTurns(alternateTurns(input.messages), true) }) }, apiKey, CHAT_TIMEOUT_MS, provider);
    return textOf((body as { content?: unknown } | undefined)?.content).trim();
  }
  const body = await call(f, `${info.base}/chat/completions`, { method: 'POST', headers, body: JSON.stringify({ model: modelId, messages: wireTurns(input.messages, false) }) }, apiKey, CHAT_TIMEOUT_MS, provider);
  const choices = (body as { choices?: { message?: { content?: unknown } }[] } | undefined)?.choices;
  return textOf(choices?.[0]?.message?.content).trim();
}

export interface ChatCompletionInput { provider: ProviderId; modelId: string; apiKey: string; messages: ChatTurn[] }

function completionText(provider: ProviderId, body: unknown): string {
  if (provider === 'anthropic') return textOf((body as { content?: unknown } | undefined)?.content).trim();
  const choices = (body as { choices?: { message?: { content?: unknown } }[] } | undefined)?.choices;
  return textOf(choices?.[0]?.message?.content).trim();
}

function streamDelta(provider: ProviderId, body: unknown, apiKey: string): string {
  const record = body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {};
  if (Array.isArray(body) || record['error']) throw new ProviderError(describeFailure(502, body, apiKey), 'other');
  if (provider === 'anthropic') {
    if (record['type'] !== 'content_block_delta') return '';
    const delta = record['delta'];
    return delta && typeof delta === 'object' ? textOf((delta as Record<string, unknown>)['text']) : '';
  }
  const choices = (body as { choices?: { delta?: { content?: unknown } }[] } | undefined)?.choices;
  return textOf(choices?.[0]?.delta?.content);
}

/** Transmite SSE de OpenAI/Anthropic y conserva cada espacio entre fragmentos. */
export async function streamChat(input: ChatCompletionInput, onDelta: (text: string) => void, f: Fetch = fetch): Promise<string> {
  const { provider, modelId, apiKey } = input;
  const info = PROVIDERS[provider];
  const headers = { 'Content-Type': 'application/json', ...authHeaders(provider, apiKey, false) };
  const anthropic = info.chat === 'anthropic';
  const url = anthropic ? `${info.base}/messages` : `${info.base}/chat/completions`;
  const payload = anthropic
    ? { model: modelId, max_tokens: 4096, messages: wireTurns(alternateTurns(input.messages), true), stream: true }
    : { model: modelId, messages: wireTurns(input.messages, false), stream: true };
  let response: Response;
  try { response = await f(url, { method: 'POST', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(CHAT_TIMEOUT_MS) }); }
  catch { throw new ProviderError('No pudimos conectar con el proveedor. Revisa tu conexión e inténtalo de nuevo.', 'network'); }

  if (!response.ok) {
    const text = await response.text();
    let body: unknown;
    try { body = JSON.parse(text); } catch { body = undefined; }
    const googleBadKey = provider === 'google' && response.status === 400 && /api key/i.test(text);
    const auth = response.status === 401 || response.status === 403 || googleBadKey;
    throw new ProviderError(describeFailure(response.status, body, apiKey), auth ? 'auth' : 'other', response.status);
  }

  // Algunos compatibles ignoran `stream` y contestan con un JSON normal.
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const body = await response.json();
    const reply = completionText(provider, body);
    if (reply) onDelta(reply);
    return reply;
  }
  if (!response.body) throw new ProviderError('El proveedor no abrió un canal de streaming.', 'other');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let reply = '';
  function consume(line: string): boolean {
    if (!line.startsWith('data:')) return true;
    const data = line.slice(5).trim();
    if (!data) return true;
    if (data === '[DONE]') return false;
    let body: unknown;
    try { body = JSON.parse(data); } catch { return true; }
    const delta = streamDelta(provider, body, apiKey);
    if (delta) { reply += delta; onDelta(delta); }
    return true;
  }
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) if (!consume(line.replace(/\r$/, ''))) return reply.trim();
    if (done) break;
  }
  if (buffer) consume(buffer.replace(/\r$/, ''));
  return reply.trim();
}

/** Si el proveedor rechaza el streaming antes de emitir texto, repite una sola vez en modo clásico. */
export async function streamChatWithFallback(input: ChatCompletionInput, onDelta: (text: string) => void, f: Fetch = fetch): Promise<string> {
  let received = false;
  try {
    const reply = await streamChat(input, text => { received = true; onDelta(text); }, f);
    if (received) return reply;
  } catch (error) {
    const unsupported = error instanceof ProviderError && error.kind === 'other' && [400, 404, 405, 501].includes(error.status ?? 0);
    if (received || !unsupported) throw error;
  }
  const reply = await completeChat(input, f);
  if (reply) onDelta(reply);
  return reply;
}
