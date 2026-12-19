import { beforeEach, describe, expect, it } from 'vitest';
import { modelStore } from '@/lib/model-store';

const sample = { name: 'Mi GPT', provider: 'openai' as const, modelId: 'gpt-x', apiKey: 'sk-proj-abcdefghijk' };
beforeEach(() => { localStorage.clear(); modelStore.setOwner(null); });

describe('Modelos propios', () => {
  it('guarda un modelo, lo deja seleccionado y lo recupera al volver a entrar', () => {
    modelStore.setOwner('ana');
    const saved = modelStore.add(sample);
    expect(modelStore.selected()?.id).toBe(saved.id);
    modelStore.setOwner(null);
    expect(modelStore.getSnapshot().models).toEqual([]);
    modelStore.setOwner('ana');
    expect(modelStore.selected()).toMatchObject({ name: 'Mi GPT', modelId: 'gpt-x' });
  });
  it('separa los modelos y las claves de cada cuenta', () => {
    modelStore.setOwner('ana'); modelStore.add(sample);
    modelStore.setOwner(null); modelStore.setOwner('luis');
    expect(modelStore.getSnapshot().models).toEqual([]);
  });
  it('rechaza nombres repetidos sin distinguir mayúsculas', () => {
    modelStore.setOwner('ana'); modelStore.add(sample);
    expect(modelStore.nameTaken('  mi gpt ')).toBe(true);
    expect(() => modelStore.add({ ...sample, name: 'MI GPT' })).toThrow('Ya tienes un modelo con ese nombre.');
  });
  it('al eliminar el seleccionado pasa al siguiente y al último deja la selección vacía', () => {
    modelStore.setOwner('ana');
    const first = modelStore.add(sample), second = modelStore.add({ ...sample, name: 'Otro' });
    expect(modelStore.selected()?.id).toBe(second.id);
    modelStore.remove(second.id);
    expect(modelStore.selected()?.id).toBe(first.id);
    modelStore.remove(first.id);
    expect(modelStore.selected()).toBeNull();
  });
  it('descarta datos guardados corruptos o con forma inválida', () => {
    localStorage.setItem('abstract.models.v1:ana', JSON.stringify([{ id: '1', name: 'Bien', provider: 'openai', modelId: 'm', apiKey: 'sk-proj-abcdefghijk' }, { id: '2', provider: 'nope' }]));
    modelStore.setOwner('ana');
    expect(modelStore.getSnapshot().models.map(model => model.name)).toEqual(['Bien']);
    modelStore.setOwner(null);
    localStorage.setItem('abstract.models.v1:ana', '{no es json');
    modelStore.setOwner('ana');
    expect(modelStore.getSnapshot().models).toEqual([]);
  });
  it('avisa a los suscriptores y permite cancelar la suscripción', () => {
    let calls = 0;
    const off = modelStore.subscribe(() => { calls += 1; });
    modelStore.openAdd(); modelStore.closeAdd();
    off(); modelStore.openAdd();
    expect(calls).toBe(2);
    modelStore.closeAdd();
  });
});
