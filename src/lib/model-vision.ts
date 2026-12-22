import type { ProviderId } from './model-providers';

/** Reconoce por el nombre los modelos que leen imágenes, para proveedores cuya API no lo informa. */
export function guessVision(provider: ProviderId, modelId: string): boolean {
  const id = modelId.toLowerCase();
  if (/embed|whisper|tts|audio|transcri|moderation|rerank|guard/.test(id)) return false;
  if (provider === 'anthropic') return !/claude-(2|instant)/.test(id);
  if (provider === 'google') return /gemini|gemma-?[34]/.test(id) && !/gemma-?3-?1b/.test(id);
  if (/vision|multimodal|pixtral|llava|[-_/.]vl([-_.:/\d]|$)|omni/.test(id)) return true;
  if (/gpt-3\.5|o1-mini|o1-preview|o3-mini|gpt-oss/.test(id)) return false;
  return /gpt-4o|gpt-4\.[15]|gpt-4-turbo|gpt-[5-9]|(^|\/)o[134](-|$)|claude-(3|opus|sonnet|haiku)|gemini|gemma-?[34]|llama-?4|grok-4|mistral-(small|medium)-(3|latest)/.test(id);
}

let catalog: Promise<Map<string, boolean>> | null = null;

/** Catálogo público de OpenRouter: indica qué entradas acepta cada modelo. */
function openRouterCatalog(f: typeof fetch) {
  catalog ??= f('https://openrouter.ai/api/v1/models')
    .then(response => { if (!response.ok) throw new Error('catalog'); return response.json(); })
    .then((body: { data?: { id?: string; architecture?: { input_modalities?: string[] } }[] }) => new Map(
      (body.data ?? []).flatMap(model => model.id && model.architecture?.input_modalities ? [[model.id, model.architecture.input_modalities.includes('image')] as const] : []),
    ))
    .catch(() => { catalog = null; return new Map<string, boolean>(); });
  return catalog;
}

export async function detectVision(provider: ProviderId, modelId: string, f: typeof fetch = fetch): Promise<boolean> {
  if (provider === 'openrouter') {
    const known = (await openRouterCatalog(f)).get(modelId);
    if (known !== undefined) return known;
  }
  return guessVision(provider, modelId);
}
