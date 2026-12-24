// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleChatStream } from '@/lib/chat-stream.server';

const append = vi.fn(async (..._args: unknown[]) => undefined);
const save = vi.fn(async () => 'x');
const model = vi.fn(async (_input: unknown) => ({ reply: 'Listo, quedó agendado.' }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getClaims: async () => ({ data: { claims: { sub: 'u1' } }, error: null }) } }) }));
vi.mock('@/lib/model-chat.server', () => ({ prepareModelChat: vi.fn(async () => ({ primary: {}, fallbacks: [], messages: [{ role: 'user', content: 'nota' }] })), appendToReply: (...args: unknown[]) => append(...args), saveModelChat: () => save() }));
vi.mock('@/lib/model-failover', () => ({ streamWithFailover: (input: unknown) => model(input) }));
afterEach(() => { vi.unstubAllEnvs(); append.mockClear(); });

const chat = '22222222-2222-4222-8222-222222222222', message = '11111111-1111-4111-8111-111111111111';
function resume() {
  vi.stubEnv('SUPABASE_URL', 'http://localhost');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'test');
  return handleChatStream(new Request('http://localhost/api/chat/stream', {
    method: 'POST', headers: { Authorization: 'Bearer a.b.c' },
    body: JSON.stringify({ conversationId: chat, text: 'nota', modelId: message, resume: { messageId: message, fallback: 'Evento creado.', links: [] } }),
  }));
}

describe('cierre de la respuesta tras el permiso', () => {
  it('añade el texto al mismo mensaje, sin crear otro', async () => {
    expect(await (await resume()).text()).toContain('"type":"done"');
    expect(append).toHaveBeenCalledWith(expect.anything(), 'u1', chat, message, 'Listo, quedó agendado.');
    expect(save).not.toHaveBeenCalled();
  });
  it('cierra el mensaje aunque el modelo falle', async () => {
    model.mockRejectedValueOnce(new Error('sin cuota'));
    await (await resume()).text();
    expect(append).toHaveBeenCalledWith(expect.anything(), 'u1', chat, message, 'Evento creado.');
  });
});
