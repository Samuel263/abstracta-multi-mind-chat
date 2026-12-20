import { beforeEach, describe, expect, it, vi } from 'vitest';
import { modelStore } from '@/lib/model-store';
import { testModelAdapter } from './model-test-adapter';
const sample = { name: 'Mi GPT', provider: 'openai' as const, modelId: 'gpt-x', apiKey: 'test-only-key' };
beforeEach(() => { localStorage.clear(); modelStore.setOwner(null); });
describe('Cloud models', () => {
  it('persists through the Cloud adapter and reloads without browser storage or keys', async () => {
    const cloud = testModelAdapter();
    await modelStore.connect('ana',cloud);
    const saved = await modelStore.add(sample);
    expect(modelStore.selected()?.id).toBe(saved.id);
    expect(modelStore.selected()).not.toHaveProperty('apiKey');
    expect(localStorage.length).toBe(0);
    modelStore.setOwner(null);
    await modelStore.connect('ana',cloud);
    expect(modelStore.selected()).toMatchObject({ name: 'Mi GPT', modelId: 'gpt-x' });
  });
  it('clears models on account change', async () => {
    await modelStore.connect('ana',testModelAdapter()); await modelStore.add(sample);
    await modelStore.connect('luis',testModelAdapter()); expect(modelStore.getSnapshot().models).toEqual([]);
  });
  it('imports old browser models and removes local keys only after Cloud succeeds', async () => {
    const id = crypto.randomUUID();
    localStorage.setItem('abstract.models.v1:ana',JSON.stringify([{id,...sample}]));
    localStorage.setItem('abstract.model.selected.v1:ana',id);
    await modelStore.connect('ana',testModelAdapter());
    expect(modelStore.selected()).toMatchObject({id,name:sample.name});
    expect(localStorage.length).toBe(0);
  });
  it('retains browser models and shows retryable error when import fails', async () => {
    localStorage.setItem('abstract.models.v1:ana',JSON.stringify([{id:crypto.randomUUID(),...sample}]));
    const cloud = testModelAdapter(); cloud.importLegacy=vi.fn().mockRejectedValue(new Error('Cloud unavailable'));
    await modelStore.connect('ana',cloud);
    expect(localStorage.getItem('abstract.models.v1:ana')).not.toBeNull();
    expect(modelStore.getSnapshot().error).toBe('Cloud unavailable');
  });
  it('rejects case-insensitive duplicates and syncs selection/deletion', async () => {
    await modelStore.connect('ana',testModelAdapter()); const first=await modelStore.add(sample);
    await expect(modelStore.add({...sample,name:'MI GPT'})).rejects.toThrow('Ya tienes');
    const second=await modelStore.add({...sample,name:'Otro'});
    await modelStore.select(first.id); expect(modelStore.selected()?.id).toBe(first.id);
    await modelStore.remove(first.id); expect(modelStore.selected()?.id).toBe(second.id);
    await modelStore.remove(second.id); expect(modelStore.selected()).toBeNull();
  });
  it('edits name and model, blocks duplicate names and closes the edit state when the model disappears', async () => {
    await modelStore.connect('ana',testModelAdapter()); const first=await modelStore.add(sample); const second=await modelStore.add({...sample,name:'Otro'});
    modelStore.openEdit(first.id); expect(modelStore.getSnapshot().editId).toBe(first.id);
    await modelStore.update({id:first.id,name:'Renombrado',modelId:'gpt-y'});
    expect(modelStore.getSnapshot().models.find(m=>m.id===first.id)).toMatchObject({name:'Renombrado',modelId:'gpt-y'});
    await expect(modelStore.update({id:first.id,name:'OTRO',modelId:'gpt-y'})).rejects.toThrow('Ya tienes');
    await modelStore.update({id:second.id,name:'otro',modelId:'gpt-z'});
    await modelStore.remove(first.id); expect(modelStore.getSnapshot().editId).toBeNull();
    modelStore.openEdit('no-existe'); expect(modelStore.getSnapshot().editId).toBeNull();
  });
  it('does not report a save as successful when Cloud rejects it', async () => {
    const cloud=testModelAdapter(); cloud.save=vi.fn().mockRejectedValue(new Error('Save failed'));
    await modelStore.connect('ana',cloud);
    await expect(modelStore.add(sample)).rejects.toThrow('Save failed');
    expect(modelStore.getSnapshot().models).toEqual([]);
    expect(modelStore.getSnapshot().pending).toBe(false);
  });
  it('ignores a stale load from the previous account', async () => {
    const cloud=testModelAdapter(); let finish: ((value: {models: [];selectedId: null}) => void) | undefined;
    cloud.load=()=>new Promise(resolve=>{finish=resolve;});
    const loading=modelStore.connect('ana',cloud); modelStore.setOwner(null); finish?.({models:[],selectedId:null}); await loading;
    expect(modelStore.getSnapshot().owner).toBeNull();
  });
});
