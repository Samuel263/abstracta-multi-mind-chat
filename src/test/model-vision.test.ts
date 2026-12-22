import { describe, expect, it, vi } from 'vitest';
import { detectVision, guessVision } from '@/lib/model-vision';

describe('detección de imágenes por modelo', () => {
  it('reconoce por nombre', () => {
    expect(guessVision('openai', 'gpt-4o-mini')).toBe(true);
    expect(guessVision('openai', 'gpt-3.5-turbo')).toBe(false);
    expect(guessVision('anthropic', 'claude-sonnet-4-5')).toBe(true);
    expect(guessVision('deepseek', 'deepseek-chat')).toBe(false);
    expect(guessVision('together', 'Qwen/Qwen2.5-VL-72B-Instruct')).toBe(true);
  });
  it('en OpenRouter manda el catálogo', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ data: [{ id: 'nvidia/x', architecture: { input_modalities: ['text', 'image'] } }] })));
    expect(await detectVision('openrouter', 'nvidia/x', f as unknown as typeof fetch)).toBe(true);
  });
});
