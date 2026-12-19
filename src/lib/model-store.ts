import { z } from 'zod';
import { apiKeySchema, providerIdSchema, type ProviderId } from './model-providers';

/**
 * Modelos propios del usuario. Las claves se guardan solo en este navegador,
 * separadas por cuenta, y nunca se escriben en la base de datos.
 */
export const modelNameSchema = z.string().trim().min(1, 'Ponle un nombre al modelo.').max(40, 'Usa 40 caracteres como máximo.');

const storedModelSchema = z.object({
  id: z.string().min(1),
  name: modelNameSchema,
  provider: providerIdSchema,
  modelId: z.string().min(1).max(200),
  apiKey: apiKeySchema,
});
export type CustomModel = z.infer<typeof storedModelSchema>;
export interface NewModel { name: string; provider: ProviderId; modelId: string; apiKey: string }

export interface ModelState { owner: string | null; models: CustomModel[]; selectedId: string | null; addOpen: boolean }

const MODELS_KEY = 'abstract.models.v1';
const SELECTED_KEY = 'abstract.model.selected.v1';

let state: ModelState = { owner: null, models: [], selectedId: null, addOpen: false };
const listeners = new Set<() => void>();

function emit(next: ModelState) { state = next; listeners.forEach(listener => listener()); }
function read(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } }
function write(key: string, value: string | null) { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* Sin almacenamiento: queda solo en memoria. */ } }
function persist(next: ModelState) {
  if (!next.owner) return;
  write(`${MODELS_KEY}:${next.owner}`, JSON.stringify(next.models));
  write(`${SELECTED_KEY}:${next.owner}`, next.selectedId);
}
function load(owner: string): Pick<ModelState, 'models' | 'selectedId'> {
  let models: CustomModel[] = [];
  try {
    const parsed: unknown = JSON.parse(read(`${MODELS_KEY}:${owner}`) ?? '[]');
    if (Array.isArray(parsed)) models = parsed.flatMap(item => { const result = storedModelSchema.safeParse(item); return result.success ? [result.data] : []; });
  } catch { models = []; }
  const saved = read(`${SELECTED_KEY}:${owner}`);
  return { models, selectedId: models.some(model => model.id === saved) ? saved : models[0]?.id ?? null };
}

export const modelStore = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  getSnapshot(): ModelState { return state; },
  selected(): CustomModel | null { return state.models.find(model => model.id === state.selectedId) ?? null; },
  /** Carga los modelos de la cuenta indicada (o vacía el estado al cerrar sesión). */
  setOwner(owner: string | null) {
    if (owner !== null && owner === state.owner) return;
    emit(owner ? { owner, ...load(owner), addOpen: false } : { owner: null, models: [], selectedId: null, addOpen: false });
  },
  nameTaken(name: string) { const wanted = name.trim().toLowerCase(); return state.models.some(model => model.name.toLowerCase() === wanted); },
  add(input: NewModel): CustomModel {
    const parsed = storedModelSchema.parse({ id: crypto.randomUUID(), ...input });
    if (modelStore.nameTaken(parsed.name)) throw new Error('Ya tienes un modelo con ese nombre.');
    const next = { ...state, models: [...state.models, parsed], selectedId: parsed.id };
    persist(next); emit(next);
    return parsed;
  },
  select(id: string) {
    if (!state.models.some(model => model.id === id) || id === state.selectedId) return;
    const next = { ...state, selectedId: id };
    persist(next); emit(next);
  },
  remove(id: string) {
    const models = state.models.filter(model => model.id !== id);
    const selectedId = state.selectedId === id ? models[0]?.id ?? null : state.selectedId;
    const next = { ...state, models, selectedId };
    persist(next); emit(next);
  },
  openAdd() { if (!state.addOpen) emit({ ...state, addOpen: true }); },
  closeAdd() { if (state.addOpen) emit({ ...state, addOpen: false }); },
};
