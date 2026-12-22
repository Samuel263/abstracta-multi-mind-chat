import { describe, expect, it } from 'vitest';
import { chatStreamInputSchema } from '@/lib/chat-stream';
import { parseSettings } from '@/lib/settings';

const id = '11111111-1111-4111-8111-111111111111';

describe('modelos desactivados para el respaldo', () => {
  it('se guardan en los ajustes y empiezan vacíos', () => {
    expect(parseSettings({}).fallbackDisabled).toEqual([]);
    expect(parseSettings({ fallbackDisabled: [id] }).fallbackDisabled).toEqual([id]);
  });
  it('viajan en la solicitud del chat', () => {
    const parsed = chatStreamInputSchema.parse({ conversationId: null, text: 'hola', modelId: id, skipFallback: [id] });
    expect(parsed.skipFallback).toEqual([id]);
  });
});
