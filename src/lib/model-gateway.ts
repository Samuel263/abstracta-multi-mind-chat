import { parseContent } from './attachments';
import { claudeVersion, modelFeatures } from './model-features';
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
const FEATURE_TIMEOUT_MS = 300_000;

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

export async function completeChat(input: ChatCompletionInput, f: Fetch = fetch): Promise<string> {
  const { provider, modelId, apiKey } = input;
  const info = PROVIDERS[provider];
  const headers = { 'Content-Type': 'application/json', ...authHeaders(provider, apiKey, false) };
  const extra = await featureParams(input, f);
  const timeout = input.web || input.reasoning ? FEATURE_TIMEOUT_MS : CHAT_TIMEOUT_MS;
  const anthropic = info.chat === 'anthropic';
  const payload = anthropic
    ? { model: modelId, max_tokens: 4096, messages: wireTurns(alternateTurns(input.messages), true), ...extra }
    : { model: modelId, messages: wireTurns(input.messages, false), ...extra };
  const body = await call(f, `${info.base}/${anthropic ? 'messages' : 'chat/completions'}`, { method: 'POST', headers, body: JSON.stringify(payload) }, apiKey, timeout, provider);
  const sources: Sources = new Map();
  readExtras(input, body, sources);
  const reply = completionText(provider, body);
  return reply ? `${reply}${sourceList(sources)}` : reply;
}

export interface ChatCompletionInput {
  provider: ProviderId; modelId: string; apiKey: string; messages: ChatTurn[];
  /** Se aplican solo si el modelo las admite. */
  web?: boolean | undefined; reasoning?: boolean | undefined;
  onThinking?: ((text: string) => void) | undefined;
  /** Búsqueda web en curso: la consulta (`''` si el proveedor no la informa) o `null` al terminar. */
  onSearch?: ((query: string | null) => void) | undefined;
}

/** Parámetros extra de búsqueda web y razonamiento para este modelo. */
export async function featureParams(input: ChatCompletionInput, f: Fetch = fetch): Promise<Record<string, unknown>> {
  if (!input.web && !input.reasoning) return {};
  const can = await modelFeatures(input.provider, input.modelId, f);
  const web = input.web && can.web, reasoning = input.reasoning && can.reasoning;
  const params: Record<string, unknown> = {};
  if (input.provider === 'anthropic') {
    if (web) params['tools'] = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }];
    if (reasoning) {
      params['max_tokens'] = 16000;
      params['thinking'] = claudeVersion(input.modelId) >= 4.6 ? { type: 'adaptive', display: 'summarized' } : { type: 'enabled', budget_tokens: 8000 };
    }
  } else if (input.provider === 'openrouter') {
    if (web) params['tools'] = [{ type: 'openrouter:web_search' }];
    if (reasoning) params['reasoning'] = { enabled: true };
  }
  return params;
}

type Sources = Map<string, string>;
function addSource(sources: Sources, value: unknown) {
  const item = value && typeof value === 'object' ? value as { url?: unknown; title?: unknown } : {};
  if (typeof item.url !== 'string' || !/^https?:\/\/\S+$/.test(item.url)) return;
  sources.set(item.url.replace(/\(/g, '%28').replace(/\)/g, '%29'), (typeof item.title === 'string' && item.title ? item.title : item.url).replace(/[\[\]\n]/g, ' '));
}
/** Reúne pensamientos y fuentes de un fragmento (`delta`) o de una respuesta completa (`message`). */
function readExtras(input: ChatCompletionInput, body: unknown, sources: Sources) {
  type Part = { type?: string; thinking?: unknown; citation?: unknown; citations?: unknown[]; reasoning?: unknown; reasoning_content?: unknown; annotations?: { url_citation?: unknown }[] };
  const record = body as { delta?: Part; content?: Part[]; choices?: { delta?: Part; message?: Part }[] } | undefined;
  const parts = input.provider === 'anthropic' ? [record?.delta, ...(Array.isArray(record?.content) ? record.content : [])] : [record?.choices?.[0]?.delta ?? record?.choices?.[0]?.message];
  for (const part of parts) {
    if (!part) continue;
    const thought = part.thinking ?? part.reasoning ?? part.reasoning_content;
    if (input.reasoning && typeof thought === 'string' && thought) input.onThinking?.(thought);
    for (const citation of [part.citation, ...(part.citations ?? [])]) addSource(sources, citation);
    for (const note of part.annotations ?? []) addSource(sources, note.url_citation);
  }
}
function sourceList(sources: Sources) {
  return sources.size ? `\n\n**Fuentes**\n${[...sources].slice(0, 8).map(([url, title]) => `- [${title}](${url})`).join('\n')}` : '';
}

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

/** Consulta de un registro `reasoning.server_tool_call` de búsqueda web de OpenRouter. */
function serverSearchQuery(detail: unknown): string {
  const record = (detail ?? {}) as { type?: unknown; tool_name?: unknown; arguments?: unknown };
  if (!String(record.type).includes('server_tool_call') || !String(record.tool_name).includes('web_search')) return '';
  try {
    const args = typeof record.arguments === 'string' ? JSON.parse(record.arguments) as unknown : record.arguments;
    const query = (args as { query?: unknown } | null)?.query;
    return typeof query === 'string' ? query.slice(0, 200) : '';
  } catch { return ''; }
}

/** Historial en el formato de la Responses API. */
function responsesInput(turns: ChatTurn[]) {
  return turns.map((turn, index) => {
    if (turn.role === 'assistant') return { type: 'message', role: 'assistant', id: `msg_${index}`, status: 'completed', content: [{ type: 'output_text', text: turn.content, annotations: [] }] };
    const { text, images } = parseContent(turn.content);
    return { type: 'message', role: 'user', content: [...(text ? [{ type: 'input_text', text }] : []), ...images.map(url => ({ type: 'input_image', detail: 'auto', image_url: url }))] };
  });
}

interface ResponsesItem { type?: string; action?: { query?: unknown }; content?: { text?: unknown; annotations?: unknown[] }[] }

/**
 * Búsqueda web en OpenRouter por la Responses API, que entrega cada búsqueda como un elemento propio con su consulta.
 * Devuelve `null` si no llegó nada, para repetir por Chat Completions.
 */
async function streamOpenRouterSearch(input: ChatCompletionInput, extra: Record<string, unknown>, onDelta: (text: string) => void, f: Fetch): Promise<string | null> {
  const { provider, modelId, apiKey } = input;
  let response: Response;
  try {
    response = await f(`${PROVIDERS[provider].base}/responses`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders(provider, apiKey, false) },
      body: JSON.stringify({ model: modelId, input: responsesInput(input.messages), stream: true, ...extra }),
      signal: AbortSignal.timeout(FEATURE_TIMEOUT_MS),
    });
  } catch { throw new ProviderError('No pudimos conectar con el proveedor. Revisa tu conexión e inténtalo de nuevo.', 'network'); }
  if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) return null;

  const sources: Sources = new Map();
  let reply = '', started = false, finalText = '';
  // Hay dos nombres posibles para cada tipo de fragmento: se usa el primero que aparezca para no duplicar.
  let textEvent = '', thoughtEvent = '';
  let visible = false;
  const clear = () => { if (visible) { visible = false; input.onSearch?.(null); } };
  function consume(line: string) {
    if (!line.startsWith('data:')) return;
    let event: { type?: string; delta?: unknown; item?: ResponsesItem; annotation?: unknown };
    try { event = JSON.parse(line.slice(5).trim()) as typeof event; } catch { return; }
    const type = String(event.type);
    if (type === 'error' || type === 'response.failed') {
      if (started) throw new ProviderError(describeFailure(502, event, apiKey), 'other');
      return;
    }
    const delta = typeof event.delta === 'string' ? event.delta : '';
    if (type === 'response.output_item.added' || type === 'response.output_item.done') {
      const item = event.item;
      if (item?.type?.includes('web_search')) {
        started = true;
        const query = item.action?.query;
        visible = true;
        input.onSearch?.(typeof query === 'string' ? query.slice(0, 200) : '');
      } else if (item?.type === 'message' && type === 'response.output_item.done') {
        for (const part of item.content ?? []) {
          if (typeof part.text === 'string') finalText += part.text;
          for (const note of part.annotations ?? []) addSource(sources, note);
        }
      }
    } else if (type === 'response.output_text.annotation.added') addSource(sources, event.annotation);
    else if ((type === 'response.output_text.delta' || type === 'response.content_part.delta') && delta) {
      textEvent ||= type;
      if (type !== textEvent) return;
      started = true; clear(); reply += delta; onDelta(delta);
    } else if (/^response\.reasoning(_text|_summary_text)?\.delta$/.test(type) && delta) {
      thoughtEvent ||= type;
      if (type !== thoughtEvent) return;
      started = true; clear(); if (input.reasoning) input.onThinking?.(delta);
    }
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) consume(line.replace(/\r$/, ''));
    if (done) break;
  }
  if (buffer) consume(buffer);
  if (!reply && finalText) { clear(); reply = finalText; onDelta(finalText); }
  if (!reply) return started ? '' : null;
  const tail = sourceList(sources);
  if (tail) onDelta(tail);
  return `${reply.trim()}${tail}`;
}

/** Transmite SSE de OpenAI/Anthropic y conserva cada espacio entre fragmentos. */
export async function streamChat(input: ChatCompletionInput, onDelta: (text: string) => void, f: Fetch = fetch): Promise<string> {
  const { provider, modelId, apiKey } = input;
  const info = PROVIDERS[provider];
  const headers = { 'Content-Type': 'application/json', ...authHeaders(provider, apiKey, false) };
  const anthropic = info.chat === 'anthropic';
  const url = anthropic ? `${info.base}/messages` : `${info.base}/chat/completions`;
  const extra = await featureParams(input, f);
  const sources: Sources = new Map();
  const payload = anthropic
    ? { model: modelId, max_tokens: 4096, messages: wireTurns(alternateTurns(input.messages), true), stream: true, ...extra }
    : { model: modelId, messages: wireTurns(input.messages, false), stream: true, ...extra };
  // Solo se avisa de una búsqueda cuando el proveedor la informa; `waiting` indica que hay un aviso visible.
  let waiting = false;
  const arrived = () => { if (waiting) { waiting = false; input.onSearch?.(null); } };
  const watched: ChatCompletionInput = { ...input, onThinking: text => { arrived(); input.onThinking?.(text); } };
  if (provider === 'openrouter' && extra['tools']) {
    const found = await streamOpenRouterSearch(input, extra, onDelta, f);
    if (found !== null) return found;
  }
  // Anthropic sí informa cada búsqueda: la consulta llega a trozos dentro de su bloque.
  let search: { index: unknown; json: string } | null = null;
  function trackSearch(body: unknown) {
    if (provider === 'openrouter') {
      const details = (body as { choices?: { delta?: { reasoning_details?: unknown } }[] }).choices?.[0]?.delta?.reasoning_details;
      for (const detail of Array.isArray(details) ? details : []) {
        const query = serverSearchQuery(detail);
        // Se apaga con el siguiente texto o pensamiento.
        if (query) { waiting = true; input.onSearch?.(query); }
      }
    }
    if (!anthropic) return;
    const event = body as { type?: string; index?: unknown; content_block?: { type?: string; name?: string }; delta?: { partial_json?: unknown } };
    if (event.type === 'content_block_start') {
      if (event.content_block?.type === 'server_tool_use' && event.content_block.name === 'web_search') { search = { index: event.index, json: '' }; input.onSearch?.(''); }
      else if (event.content_block?.type === 'web_search_tool_result') input.onSearch?.(null);
    } else if (search && event.index === search.index) {
      if (typeof event.delta?.partial_json === 'string') search.json += event.delta.partial_json;
      if (event.type === 'content_block_stop') {
        try {
          const query = (JSON.parse(search.json) as { query?: unknown }).query;
          if (typeof query === 'string') input.onSearch?.(query.slice(0, 200));
        } catch { /* Sin consulta legible: queda el texto genérico. */ }
        search = null;
      }
    }
  }
  let response: Response;
  try { response = await f(url, { method: 'POST', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(input.web || input.reasoning ? FEATURE_TIMEOUT_MS : CHAT_TIMEOUT_MS) }); }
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
    readExtras(input, body, sources);
    const text = completionText(provider, body);
    const reply = text ? `${text}${sourceList(sources)}` : text;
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
    const known = sources.size;
    readExtras(watched, body, sources);
    if (delta || sources.size > known) arrived();
    trackSearch(body);
    if (delta) { reply += delta; onDelta(delta); }
    return true;
  }
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) if (!consume(line.replace(/\r$/, ''))) return finish();
    if (done) break;
  }
  if (buffer) consume(buffer.replace(/\r$/, ''));
  return finish();
  function finish() {
    const tail = reply.trim() ? sourceList(sources) : '';
    if (tail) onDelta(tail);
    return `${reply.trim()}${tail}`;
  }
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
