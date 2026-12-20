import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { encryptModelKey, decryptModelKey } from './model-credentials.server';
import { savedModelSchema, type CloudModelState, type CustomModel, type UpdateModel, type newModelSchema } from './model-contract';
import type { z } from 'zod';
import { PROVIDERS, providerLabel, type ProviderId } from './model-providers';
import { ProviderError, detectProvider, listModels } from './model-gateway';
import type { ModelCandidate } from './model-failover';

const columns = 'id,name,provider,model_id';
function dto(row: { id: string; name: string; provider: string; model_id: string }): CustomModel {
  return savedModelSchema.parse({ id: row.id, name: row.name, provider: row.provider, modelId: row.model_id });
}
export async function listSavedModels(owner: string): Promise<CloudModelState> {
  const models: CustomModel[] = [];
  for (let offset = 0; ; ) {
    const result = await supabaseAdmin.from('saved_models').select(columns).eq('owner_id', owner).order('created_at').order('id').range(offset, offset + 199);
    if (result.error) throw new Error('No se pudieron cargar tus modelos de Cloud. Inténtalo nuevamente.');
    if (!result.data.length) break;
    models.push(...result.data.map(dto)); offset += result.data.length;
  }
  const profile = await supabaseAdmin.from('profiles').select('selected_model_id').eq('id', owner).single();
  if (profile.error) throw new Error('No se pudo cargar tu selección de modelo.');
  const selectedId = models.some(model => model.id === profile.data.selected_model_id) ? profile.data.selected_model_id : models[0]?.id ?? null;
  return { models, selectedId };
}
export async function saveSavedModel(owner: string, input: z.infer<typeof newModelSchema>, importing = false): Promise<CustomModel> {
  const existing = await supabaseAdmin.from('saved_models').select(`${columns},owner_id`).eq('id', input.id).maybeSingle();
  if (existing.error) throw new Error('No se pudo guardar el modelo.');
  if (existing.data) {
    if (existing.data.owner_id !== owner) throw new Error('No tienes acceso a este modelo.');
    return dto(existing.data);
  }
  if (importing) {
    const all = await listSavedModels(owner);
    const same = all.models.find(model => model.name.toLowerCase() === input.name.toLowerCase());
    if (same) return same;
  }
  const result = await supabaseAdmin.from('saved_models').insert({ id: input.id, owner_id: owner, name: input.name, provider: input.provider, model_id: input.modelId, api_key_ciphertext: await encryptModelKey(input.apiKey, owner, input.id) }).select(columns).single();
  if (result.error) throw new Error(result.error.code === '23505' ? 'Ya tienes un modelo con ese nombre.' : 'No se pudo guardar el modelo en Cloud. Inténtalo nuevamente.');
  return dto(result.data);
}
export async function selectSavedModel(owner: string, id: string) {
  const model = await supabaseAdmin.from('saved_models').select('id').eq('id', id).eq('owner_id', owner).single();
  if (model.error) throw new Error('No tienes acceso a este modelo.');
  const result = await supabaseAdmin.from('profiles').update({ selected_model_id: id }).eq('id', owner);
  if (result.error) throw new Error('No se pudo guardar tu selección de modelo.');
}
export async function deleteSavedModel(owner: string, id: string) {
  const result = await supabaseAdmin.from('saved_models').delete().eq('owner_id', owner).eq('id', id);
  if (result.error) throw new Error('No se pudo eliminar el modelo de Cloud.');
}
export async function resolveSavedModel(owner: string, id: string) {
  const result = await supabaseAdmin.from('saved_models').select('id,provider,model_id,api_key_ciphertext').eq('id', id).eq('owner_id', owner).single();
  if (result.error) throw new Error('No tienes acceso a este modelo. Vuelve a seleccionarlo.');
  return { provider: result.data.provider as ProviderId, modelId: result.data.model_id, apiKey: await decryptModelKey(result.data.api_key_ciphertext, owner, id) };
}

/** El modelo elegido y, en orden de creación, los demás modelos del usuario para usarlos si el elegido falla. */
export async function listModelCandidates(owner: string, primaryId: string): Promise<{ primary: ModelCandidate; fallbacks: ModelCandidate[] }> {
  const { models } = await listSavedModels(owner);
  const toCandidate = (model: CustomModel): ModelCandidate => ({ id: model.id, name: model.name, provider: model.provider, load: () => resolveSavedModel(owner, model.id) });
  const chosen = models.find(model => model.id === primaryId);
  if (!chosen) throw new Error('No tienes acceso a este modelo. Vuelve a seleccionarlo.');
  return { primary: toCandidate(chosen), fallbacks: models.filter(model => model.id !== primaryId).map(toCandidate) };
}

/** Modelos disponibles con la clave guardada, para el menú de edición. Incluye siempre el modelo actual. */
export async function listSavedModelOptions(owner: string, id: string) {
  const saved = await resolveSavedModel(owner, id);
  try {
    const models = await listModels(saved.provider, saved.apiKey);
    const withCurrent = models.some(model => model.id === saved.modelId) ? models : [{ id: saved.modelId, label: saved.modelId }, ...models];
    return { provider: saved.provider, providerLabel: PROVIDERS[saved.provider].label, models: withCurrent };
  } catch (error) {
    throw new Error(error instanceof ProviderError ? `No pudimos consultar los modelos con la API key guardada: ${error.message}` : 'No se pudieron consultar los modelos de este proveedor.');
  }
}

/** Edita nombre y modelo; si llega una API key nueva, la valida con el proveedor y reemplaza la guardada. */
export async function updateSavedModel(owner: string, input: UpdateModel): Promise<CustomModel> {
  const current = await supabaseAdmin.from('saved_models').select('id').eq('id', input.id).eq('owner_id', owner).maybeSingle();
  if (current.error || !current.data) throw new Error('No tienes acceso a este modelo.');
  const patch: { name: string; model_id: string; provider?: string; api_key_ciphertext?: string } = { name: input.name, model_id: input.modelId };
  if (input.apiKey) {
    let found: Awaited<ReturnType<typeof detectProvider>>;
    try { found = await detectProvider(input.apiKey); }
    catch (error) { throw new Error(error instanceof ProviderError ? error.message : 'No se pudo validar la API key. Inténtalo nuevamente.'); }
    if (!found.models.some(model => model.id === input.modelId)) throw new Error(`El modelo elegido no está disponible con esta API key de ${providerLabel(found.provider)}.`);
    patch.provider = found.provider;
    patch.api_key_ciphertext = await encryptModelKey(input.apiKey, owner, input.id);
  }
  const result = await supabaseAdmin.from('saved_models').update(patch).eq('id', input.id).eq('owner_id', owner).select(columns).single();
  if (result.error) throw new Error(result.error.code === '23505' ? 'Ya tienes un modelo con ese nombre.' : 'No se pudieron guardar los cambios del modelo. Inténtalo nuevamente.');
  return dto(result.data);
}
