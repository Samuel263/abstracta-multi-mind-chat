import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { encryptModelKey, decryptModelKey } from './model-credentials.server';
import { savedModelSchema, type CloudModelState, type CustomModel, type newModelSchema } from './model-contract';
import type { z } from 'zod';
import type { ProviderId } from './model-providers';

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
