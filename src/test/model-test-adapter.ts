import type { ModelAdapter, CloudModelState, CustomModel } from '@/lib/model-contract';
// In-memory Cloud substitute for interaction tests; never used by the app.
export function testModelAdapter(): ModelAdapter {
  let state: CloudModelState = { models: [], selectedId: null };
  return {
    async load() { return { models: [...state.models], selectedId: state.selectedId }; },
    async save(input) {
      const { apiKey: _key, ...model } = input;
      if (state.models.some(m => m.name.toLowerCase() === model.name.toLowerCase())) throw new Error('Ya tienes un modelo con ese nombre.');
      state = { models: [...state.models, model], selectedId: model.id }; return model;
    },
    async update(input) {
      const { apiKey: _key, ...patch } = input;
      if (state.models.some(m => m.id !== patch.id && m.name.toLowerCase() === patch.name.toLowerCase())) throw new Error('Ya tienes un modelo con ese nombre.');
      const current = state.models.find(m => m.id === patch.id);
      if (!current) throw new Error('No tienes acceso a este modelo.');
      const next = { ...current, name: patch.name, modelId: patch.modelId };
      state = { ...state, models: state.models.map(m => m.id === patch.id ? next : m) }; return next;
    },
    async select(id) { state.selectedId = id; },
    async remove(id) { state.models = state.models.filter(m => m.id !== id); if(state.selectedId === id) state.selectedId = state.models[0]?.id ?? null; },
    async importLegacy(models, selectedId) {
      for (const input of models) { const { apiKey: _key, ...model } = input; if (!state.models.some(m => m.id === model.id)) state.models.push(model as CustomModel); }
      state.selectedId = selectedId ?? state.models[0]?.id ?? null;
    },
  };
}
