import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { newModelSchema, updateModelSchema } from './model-contract';

export const loadSavedModels = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { listSavedModels } = await import('./saved-models.server');
  return listSavedModels(context.userId);
});
export const saveCloudModel = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(newModelSchema).handler(async ({ context, data }) => {
  const { saveSavedModel } = await import('./saved-models.server');
  return saveSavedModel(context.userId, data);
});
export const selectCloudModel = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  const { selectSavedModel } = await import('./saved-models.server');
  await selectSavedModel(context.userId, data.id);
});
export const deleteCloudModel = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  const { deleteSavedModel } = await import('./saved-models.server');
  await deleteSavedModel(context.userId, data.id);
});
export const importBrowserModels = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ models: z.array(newModelSchema).max(20), selectedId: z.string().uuid().nullable() })).handler(async ({ context, data }) => {
  const { saveSavedModel, selectSavedModel } = await import('./saved-models.server');
  let selected: string | null = null;
  for (const input of data.models) {
    const model = await saveSavedModel(context.userId, input, true);
    if (input.id === data.selectedId) selected = model.id;
  }
  if (selected) await selectSavedModel(context.userId, selected);
});
export const updateCloudModel = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(updateModelSchema).handler(async ({ context, data }) => {
  const { updateSavedModel } = await import('./saved-models.server');
  return updateSavedModel(context.userId, data);
});
export const loadSavedModelOptions = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  const { listSavedModelOptions } = await import('./saved-models.server');
  return listSavedModelOptions(context.userId, data.id);
});
