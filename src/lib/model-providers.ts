import { z } from 'zod';

/**
 * Registro de proveedores soportados para modelos propios (BYOK).
 * Las URLs base son constantes: el servidor nunca llama a una URL que venga del cliente.
 */
export const PROVIDER_IDS = ['openai', 'anthropic', 'google', 'openrouter', 'groq', 'mistral', 'deepseek', 'xai', 'together', 'fireworks', 'cerebras'] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];
export const providerIdSchema = z.enum(PROVIDER_IDS);

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  /** Protocolo de chat: `openai` = /chat/completions compatible; `anthropic` = /messages. */
  chat: 'openai' | 'anthropic';
  /** Base para el chat (y para listar modelos salvo que `listBase` indique otra). */
  base: string;
  listBase?: string;
  /** Ruta autenticada para validar la clave cuando el listado de modelos es público. */
  validatePath?: string;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  openai: { id: 'openai', label: 'OpenAI', chat: 'openai', base: 'https://api.openai.com/v1' },
  anthropic: { id: 'anthropic', label: 'Anthropic', chat: 'anthropic', base: 'https://api.anthropic.com/v1' },
  google: { id: 'google', label: 'Google AI Studio', chat: 'openai', base: 'https://generativelanguage.googleapis.com/v1beta/openai', listBase: 'https://generativelanguage.googleapis.com/v1beta' },
  openrouter: { id: 'openrouter', label: 'OpenRouter', chat: 'openai', base: 'https://openrouter.ai/api/v1', validatePath: '/key' },
  groq: { id: 'groq', label: 'Groq', chat: 'openai', base: 'https://api.groq.com/openai/v1' },
  mistral: { id: 'mistral', label: 'Mistral', chat: 'openai', base: 'https://api.mistral.ai/v1' },
  deepseek: { id: 'deepseek', label: 'DeepSeek', chat: 'openai', base: 'https://api.deepseek.com' },
  xai: { id: 'xai', label: 'xAI', chat: 'openai', base: 'https://api.x.ai/v1' },
  together: { id: 'together', label: 'Together AI', chat: 'openai', base: 'https://api.together.xyz/v1' },
  fireworks: { id: 'fireworks', label: 'Fireworks AI', chat: 'openai', base: 'https://api.fireworks.ai/inference/v1' },
  cerebras: { id: 'cerebras', label: 'Cerebras', chat: 'openai', base: 'https://api.cerebras.ai/v1' },
};

export function providerLabel(id: ProviderId) { return PROVIDERS[id].label; }

export const apiKeySchema = z.string().trim().min(8, 'La API key es demasiado corta.').max(400, 'La API key es demasiado larga.').regex(/^\S+$/, 'La API key no puede contener espacios.');

/**
 * Proveedores posibles para una clave, en orden de prioridad.
 * Los prefijos únicos devuelven un solo candidato; los ambiguos (`sk-…`, sin prefijo)
 * devuelven varios y el servidor decide probando cuál acepta la clave.
 */
export function candidateProviders(rawKey: string): ProviderId[] {
  const key = rawKey.trim();
  if (key.startsWith('sk-ant-')) return ['anthropic'];
  if (key.startsWith('sk-or-')) return ['openrouter'];
  if (/^sk-(proj|svcacct|admin)-/.test(key)) return ['openai'];
  if (key.startsWith('AIza') || key.startsWith('AQ.')) return ['google'];
  if (key.startsWith('gsk_')) return ['groq'];
  if (key.startsWith('xai-')) return ['xai'];
  if (key.startsWith('fw_')) return ['fireworks'];
  if (key.startsWith('csk-')) return ['cerebras'];
  if (key.startsWith('sk-')) return key.includes('T3BlbkFJ') ? ['openai'] : ['openai', 'deepseek'];
  if (/^[a-f0-9]{64}$/i.test(key)) return ['together'];
  if (/^[A-Za-z0-9]{32}$/.test(key)) return ['mistral'];
  return ['mistral', 'together'];
}

export interface ModelOption {
  id: string;
  label: string;
  /** Capacidades que informa el proveedor; si faltan, no se sabe. */
  free?: boolean;
  vision?: boolean;
  tools?: boolean;
  reasoning?: boolean;
}

/** Modelos que no sirven para chat de texto (embeddings, audio, imagen, moderación…). */
const NON_CHAT = /embed|whisper|tts|dall-?e|moderation|transcribe|realtime|audio|image|rerank|guard|speech|sora|vision-preview|search-preview/i;

interface RawModel { id?: unknown; name?: unknown; display_name?: unknown; displayName?: unknown; created?: unknown; created_at?: unknown; type?: unknown; capabilities?: { completion_chat?: unknown; vision?: unknown; function_calling?: unknown }; pricing?: { prompt?: unknown; completion?: unknown }; architecture?: { input_modalities?: unknown }; supported_parameters?: unknown; supportedGenerationMethods?: unknown }

function asList(json: unknown): RawModel[] {
  if (Array.isArray(json)) return json as RawModel[];
  if (json && typeof json === 'object') {
    const record = json as Record<string, unknown>;
    for (const field of ['data', 'models']) if (Array.isArray(record[field])) return record[field] as RawModel[];
  }
  return [];
}
function sortKey(model: RawModel): number {
  if (typeof model.created === 'number') return model.created;
  if (typeof model.created_at === 'string') return Date.parse(model.created_at) || 0;
  return 0;
}

/** Solo lo que dice la API: OpenRouter informa precio y capacidades; Mistral, capacidades. */
function capabilities(provider: ProviderId, model: RawModel): Omit<ModelOption, 'id' | 'label'> {
  const found: Omit<ModelOption, 'id' | 'label'> = {};
  if (provider === 'openrouter') {
    const { pricing, architecture, supported_parameters: params } = model;
    if (pricing && Number(pricing.prompt) === 0 && Number(pricing.completion) === 0) found.free = true;
    if (Array.isArray(architecture?.input_modalities)) found.vision = architecture.input_modalities.includes('image');
    if (Array.isArray(params)) {
      if (params.includes('tools')) found.tools = true;
      if (params.includes('reasoning')) found.reasoning = true;
    }
  }
  if (provider === 'mistral') {
    if (typeof model.capabilities?.vision === 'boolean') found.vision = model.capabilities.vision;
    if (model.capabilities?.function_calling === true) found.tools = true;
  }
  return found;
}

/** Convierte la respuesta de listado de cada proveedor en una lista uniforme, sin duplicados. */
export function normalizeModels(provider: ProviderId, json: unknown): ModelOption[] {
  const seen = new Set<string>();
  const entries = asList(json).filter(model => {
    if (provider === 'google') return Array.isArray(model.supportedGenerationMethods) && model.supportedGenerationMethods.includes('generateContent');
    if (provider === 'mistral') return model.capabilities?.completion_chat !== false;
    if (provider === 'together') return model.type === undefined || model.type === 'chat';
    return true;
  });
  const sorted = [...entries].sort((a, b) => sortKey(b) - sortKey(a));
  const options: ModelOption[] = [];
  for (const model of sorted) {
    let id = typeof model.id === 'string' ? model.id : typeof model.name === 'string' ? model.name : '';
    if (provider === 'google') id = id.replace(/^models\//, '');
    if (!id || seen.has(id)) continue;
    if (provider !== 'openrouter' && NON_CHAT.test(id)) continue;
    if (provider === 'google' && /embedding|aqa|imagen|veo|tts/i.test(id)) continue;
    seen.add(id);
    const label = [model.display_name, model.displayName, provider === 'openrouter' ? model.name : undefined].find((value): value is string => typeof value === 'string' && value.length > 0);
    options.push({ id, label: label ?? id, ...capabilities(provider, model) });
  }
  if (!sorted.some(model => sortKey(model) > 0)) options.sort((a, b) => a.id.localeCompare(b.id));
  return options;
}
