import { newModelSchema, updateModelSchema, type CustomModel, type NewModel, type ModelAdapter, type UpdateModel } from './model-contract';
export { modelNameSchema } from './model-contract';
export type { CustomModel, NewModel, UpdateModel } from './model-contract';

export interface ModelState { owner: string | null; models: CustomModel[]; selectedId: string | null; addOpen: boolean; editId: string | null; loading: boolean; pending: boolean; error: string }
let state: ModelState = { owner: null, models: [], selectedId: null, addOpen: false, editId: null, loading: false, pending: false, error: '' };
let adapter: ModelAdapter | null = null;
let generation = 0;
const listeners = new Set<() => void>();
function emit(next: ModelState) { state = next; listeners.forEach(listener => listener()); }
function read(key: string) { try { return localStorage.getItem(key); } catch { return null; } }
function legacy(owner: string) {
  try {
    const parsed: unknown = JSON.parse(read(`abstract.models.v1:${owner}`) ?? '[]');
    return Array.isArray(parsed) ? parsed.flatMap(item => { const value = newModelSchema.safeParse(item); return value.success ? [value.data] : []; }) : [];
  } catch { return []; }
}
function clearLegacy(owner: string) { try { localStorage.removeItem(`abstract.models.v1:${owner}`); localStorage.removeItem(`abstract.model.selected.v1:${owner}`); } catch { /* Retry on next visit if browser denies removal. */ } }
async function refresh(ticket: number, cloud: ModelAdapter) {
  const next = await cloud.load();
  if (ticket === generation) emit({ ...state, ...next, editId: state.editId && next.models.some(model => model.id === state.editId) ? state.editId : null, loading: false, error: '' });
}
async function mutation<T>(work: (cloud: ModelAdapter) => Promise<T>): Promise<T> {
  const cloud = adapter, ticket = generation;
  if (!cloud || !state.owner || state.loading) throw new Error('Espera a que tus modelos de Cloud terminen de cargar.');
  if (state.pending) throw new Error('Hay un cambio de modelo en curso. Inténtalo nuevamente.');
  emit({ ...state, pending: true, error: '' });
  try {
    const result = await work(cloud);
    await refresh(ticket, cloud);
    return result;
  } catch (error) {
    if (ticket === generation) emit({ ...state, error: error instanceof Error ? error.message : 'No se pudo sincronizar el modelo con Cloud.' });
    throw error;
  } finally { if (ticket === generation) emit({ ...state, pending: false }); }
}
export const modelStore = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  getSnapshot(): ModelState { return state; },
  selected(): CustomModel | null { return state.models.find(model => model.id === state.selectedId) ?? null; },
  setOwner(owner: string | null) {
    generation += 1; adapter = null;
    emit({ owner, models: [], selectedId: null, addOpen: false, editId: null, loading: !!owner, pending: false, error: '' });
  },
  async connect(owner: string, cloud: ModelAdapter) {
    modelStore.setOwner(owner); adapter = cloud;
    await modelStore.reload();
  },
  async reload() {
    const cloud = adapter, owner = state.owner, ticket = generation;
    if (!cloud || !owner) return;
    emit({ ...state, loading: true, error: '' });
    try {
      const selectedId = read(`abstract.model.selected.v1:${owner}`);
      const old = legacy(owner).sort((a,b) => Number(a.id === selectedId) - Number(b.id === selectedId));
      for (let offset = 0; offset < old.length; offset += 20) {
        await cloud.importLegacy(old.slice(offset, offset + 20), old.some(model => model.id === selectedId) ? selectedId : null);
      }
      await refresh(ticket, cloud);
      if (ticket === generation) clearLegacy(owner);
    } catch (error) {
      if (ticket === generation) emit({ ...state, loading: false, error: error instanceof Error ? error.message : 'No se pudieron cargar tus modelos de Cloud. Reintenta para sincronizarlos.' });
    }
  },
  nameTaken(name: string, exceptId?: string) { return state.models.some(model => model.id !== exceptId && model.name.toLowerCase() === name.trim().toLowerCase()); },
  async add(input: NewModel): Promise<CustomModel> {
    const parsed = newModelSchema.parse({ id: crypto.randomUUID(), ...input });
    if (modelStore.nameTaken(parsed.name)) throw new Error('Ya tienes un modelo con ese nombre.');
    return mutation(cloud => cloud.save(parsed));
  },
  async update(input: UpdateModel): Promise<CustomModel> {
    const parsed = updateModelSchema.parse(input);
    if (!state.models.some(model => model.id === parsed.id)) throw new Error('Este modelo ya no existe.');
    if (modelStore.nameTaken(parsed.name, parsed.id)) throw new Error('Ya tienes un modelo con ese nombre.');
    return mutation(cloud => cloud.update(parsed));
  },
  async select(id: string) {
    if (!state.models.some(model => model.id === id) || id === state.selectedId) return;
    await mutation(cloud => cloud.select(id));
  },
  async remove(id: string) { await mutation(cloud => cloud.remove(id)); },
  openAdd() { if (!state.addOpen) emit({ ...state, addOpen: true }); },
  openEdit(id: string) { if (state.models.some(model => model.id === id) && state.editId !== id) emit({ ...state, editId: id }); },
  closeEdit() { if (!state.pending && state.editId) emit({ ...state, editId: null }); },
  closeAdd() { if (!state.pending && state.addOpen) emit({ ...state, addOpen: false }); },
};
