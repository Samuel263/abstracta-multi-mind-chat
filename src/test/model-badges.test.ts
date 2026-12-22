import { describe, expect, it } from 'vitest';
import { normalizeModels } from '@/lib/model-providers';

describe('capacidades de los modelos', () => {
  it('lee precio y capacidades de OpenRouter', () => {
    const [model] = normalizeModels('openrouter', { data: [{ id: 'a/b:free', pricing: { prompt: '0', completion: '0' }, architecture: { input_modalities: ['text', 'image'] }, supported_parameters: ['tools', 'reasoning'] }] });
    expect(model).toMatchObject({ free: true, vision: true, tools: true, reasoning: true });
  });
  it('no inventa datos cuando el proveedor no los da', () => {
    expect(normalizeModels('openai', { data: [{ id: 'gpt-4o' }] })).toEqual([{ id: 'gpt-4o', label: 'gpt-4o' }]);
  });
});
