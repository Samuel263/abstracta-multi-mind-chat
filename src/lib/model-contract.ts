import { z } from 'zod';
import { apiKeySchema, providerIdSchema } from './model-providers';

export const modelNameSchema = z.string().trim().min(1, 'Ponle un nombre al modelo.').max(40, 'Usa 40 caracteres como máximo.');
export const savedModelSchema = z.object({ id: z.string().uuid(), name: modelNameSchema, provider: providerIdSchema, modelId: z.string().min(1).max(200) });
export const newModelSchema = savedModelSchema.extend({ apiKey: apiKeySchema });
export const updateModelSchema = z.object({ id: z.string().uuid(), name: modelNameSchema, modelId: z.string().min(1).max(200), apiKey: apiKeySchema.optional() });
export type UpdateModel = z.infer<typeof updateModelSchema>;
export type CustomModel = z.infer<typeof savedModelSchema>;
export type NewModel = Omit<z.infer<typeof newModelSchema>, 'id'>;
export interface CloudModelState { models: CustomModel[]; selectedId: string | null }
export interface ModelAdapter {
  load(): Promise<CloudModelState>;
  save(input: z.infer<typeof newModelSchema>): Promise<CustomModel>;
  update(input: UpdateModel): Promise<CustomModel>;
  select(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  importLegacy(models: z.infer<typeof newModelSchema>[], selectedId: string | null): Promise<void>;
}
