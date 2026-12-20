import { describe, expect, it } from 'vitest';
import { candidateProviders, normalizeModels } from '@/lib/model-providers';

describe('Detección de proveedor por formato de clave', () => {
  it.each([
    ['sk-ant-api03-abcdefghijklmnop', ['anthropic']],
    ['sk-or-v1-abcdefghijklmnop', ['openrouter']],
    ['sk-proj-abcdefghijklmnop', ['openai']],
    ['AIzaSyA-abcdefghijklmnopqrstuvwxyz012345', ['google']],
    ['gsk_abcdefghijklmnop', ['groq']],
    ['xai-abcdefghijklmnop', ['xai']],
    ['fw_abcdefghijklmnop', ['fireworks']],
    ['csk-abcdefghijklmnop', ['cerebras']],
  ])('reconoce %s sin ambigüedad', (key, expected) => {
    expect(candidateProviders(key)).toEqual(expected);
  });
  it('prueba varios candidatos cuando el prefijo es ambiguo', () => {
    expect(candidateProviders('sk-0123456789abcdef0123456789abcdef')).toEqual(['openai', 'deepseek']);
    expect(candidateProviders('sk-abcT3BlbkFJdef')).toEqual(['openai']);
    expect(candidateProviders('a'.repeat(32))).toEqual(['mistral']);
    expect(candidateProviders('a1'.repeat(32))).toEqual(['together']);
    expect(candidateProviders('claveRaraSinPrefijo123')).toEqual(['mistral', 'together']);
  });
  it('reconoce las claves de Google AI Studio (AIza… y AQ.…)', () => {
    expect(candidateProviders('AIzaSyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q')).toEqual(['google']);
    expect(candidateProviders('AQ.Ab8RN6Iexample-key-value')).toEqual(['google']);
  });
  it('ignora espacios alrededor de la clave', () => {
    expect(candidateProviders('  sk-ant-abc  ')).toEqual(['anthropic']);
  });
});

describe('Normalización de listas de modelos', () => {
  it('descarta embeddings, audio e imágenes y ordena por fecha', () => {
    const list = normalizeModels('openai', { data: [
      { id: 'text-embedding-3-small', created: 5 },
      { id: 'gpt-old', created: 10 },
      { id: 'whisper-1', created: 3 },
      { id: 'gpt-new', created: 99 },
      { id: 'gpt-new', created: 99 },
    ] });
    expect(list.map(model => model.id)).toEqual(['gpt-new', 'gpt-old']);
  });
  it('en Google quita el prefijo models/ y exige generateContent', () => {
    const list = normalizeModels('google', { models: [
      { name: 'models/gemini-2.0-flash', displayName: 'Gemini 2.0 Flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
    ] });
    expect(list).toEqual([{ id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' }]);
  });
  it('usa display_name de Anthropic y acepta listas planas de Together', () => {
    expect(normalizeModels('anthropic', { data: [{ id: 'claude-x', display_name: 'Claude X', created_at: '2026-01-01T00:00:00Z' }] })).toEqual([{ id: 'claude-x', label: 'Claude X' }]);
    expect(normalizeModels('together', [{ id: 'b/chat', type: 'chat' }, { id: 'a/image', type: 'image' }]).map(model => model.id)).toEqual(['b/chat']);
  });
  it('no filtra por nombre en OpenRouter y usa el nombre legible', () => {
    expect(normalizeModels('openrouter', { data: [{ id: 'openai/gpt-image-mini', name: 'GPT Image Mini' }] })).toEqual([{ id: 'openai/gpt-image-mini', label: 'GPT Image Mini' }]);
  });
  it('tolera respuestas inesperadas', () => {
    expect(normalizeModels('openai', null)).toEqual([]);
    expect(normalizeModels('openai', { data: 'nope' })).toEqual([]);
  });
});
