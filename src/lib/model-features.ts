import type { ProviderId } from './model-providers';

/** Funciones que la app sabe activar en cada modelo. */
export interface ModelFeatures { web: boolean; reasoning: boolean }

/** Versión de un id de Claude: `claude-3-7-sonnet-…` → 3.7, `claude-sonnet-4-5-…` → 4.5. */
export function claudeVersion(modelId: string): number {
  const match = /claude-(?:[a-z]+-)?(\d+)(?:-(\d{1,2})(?!\d))?/.exec(modelId.toLowerCase());
  // Sin número (p. ej. vistas previas) se trata como un modelo reciente.
  return match ? Number(match[1]) + Number(match[2] ?? 0) / 10 : 99;
}

let catalog: Promise<Map<string, string[]>> | null = null;
function openRouterParameters(f: typeof fetch) {
  catalog ??= f('https://openrouter.ai/api/v1/models')
    .then(response => { if (!response.ok) throw new Error('catalog'); return response.json(); })
    .then((body: { data?: { id?: string; supported_parameters?: string[] }[] }) => new Map((body.data ?? []).flatMap(model => model.id ? [[model.id, model.supported_parameters ?? []] as const] : [])))
    .catch(() => { catalog = null; return new Map<string, string[]>(); });
  return catalog;
}

export async function modelFeatures(provider: ProviderId, modelId: string, f: typeof fetch = fetch): Promise<ModelFeatures> {
  if (provider === 'anthropic') {
    const version = claudeVersion(modelId);
    return { web: version >= 3.5, reasoning: version >= 3.7 };
  }
  if (provider === 'openrouter') {
    const parameters = (await openRouterParameters(f)).get(modelId) ?? [];
    // La búsqueda es una herramienta que el modelo decide usar: necesita soportar herramientas.
    return { web: parameters.includes('tools'), reasoning: parameters.includes('reasoning') };
  }
  // DeepSeek Reasoner siempre razona y devuelve sus pensamientos.
  return { web: false, reasoning: provider === 'deepseek' && /reasoner/i.test(modelId) };
}
