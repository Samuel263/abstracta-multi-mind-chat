import { describe, expect, it, vi } from 'vitest';
import { ProviderError, alternateTurns, completeChat, detectProvider, listModels, streamChat, streamChatWithFallback } from '@/lib/model-gateway';

function reply(status: number, body: unknown) { return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }); }
const f = (impl: (url: string, init: RequestInit) => Response | Promise<Response>) => vi.fn((url: string | URL | Request, init?: RequestInit) => Promise.resolve(impl(String(url), init ?? {}))) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

describe('Detección probando proveedores', () => {
  it('con un prefijo único valida solo ese proveedor y devuelve sus modelos', async () => {
    const fetcher = f(() => reply(200, { data: [{ id: 'claude-sonnet', display_name: 'Claude Sonnet' }] }));
    const result = await detectProvider('sk-ant-secret-key-123', fetcher);
    expect(result.provider).toBe('anthropic');
    expect(result.models).toEqual([{ id: 'claude-sonnet', label: 'Claude Sonnet' }]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/models?limit=1000');
    expect(init.headers).toMatchObject({ 'x-api-key': 'sk-ant-secret-key-123', 'anthropic-version': '2023-06-01' });
  });
  it('con una clave ambigua elige el proveedor que la acepta', async () => {
    const fetcher = f(url => url.startsWith('https://api.deepseek.com') ? reply(200, { data: [{ id: 'deepseek-chat' }] }) : reply(401, { error: { message: 'bad key' } }));
    const result = await detectProvider('sk-0123456789abcdef0123456789abcdef', fetcher);
    expect(result.provider).toBe('deepseek');
    expect(result.models.map(model => model.id)).toEqual(['deepseek-chat']);
  });
  it('en OpenRouter valida con una ruta autenticada antes de listar', async () => {
    const fetcher = f(url => url.endsWith('/key') ? reply(401, { error: { message: 'no auth' } }) : reply(200, { data: [{ id: 'a/b', name: 'AB' }] }));
    await expect(detectProvider('sk-or-v1-invalid-key-000', fetcher)).rejects.toThrow('OpenRouter no aceptó esta API key');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('en Google trata el 400 de clave inválida como clave rechazada', async () => {
    const fetcher = f(() => reply(400, { error: { message: 'API key not valid. Please pass a valid API key.' } }));
    await expect(detectProvider('AIzaSyInvalidInvalidInvalidInvalid0000', fetcher)).rejects.toMatchObject({ kind: 'auth', message: expect.stringContaining('Google AI Studio no aceptó') });
  });
  it('en Google lee el mensaje cuando el error llega dentro de un arreglo', async () => {
    const fetcher = f(() => reply(429, [{ error: { code: 429, message: 'Quota exceeded for this model', status: 'RESOURCE_EXHAUSTED' } }]));
    await expect(completeChat({ provider: 'google', modelId: 'gemini-x', apiKey: 'AIzaSyKeyKeyKeyKeyKeyKeyKey000000000', messages: [{ role: 'user', content: 'Hola' }] }, fetcher)).rejects.toMatchObject({ status: 429, message: expect.stringContaining('Quota exceeded') });
  });
  it('avisa cuando ningún proveedor ambiguo acepta la clave', async () => {
    const fetcher = f(() => reply(401, { error: 'nope' }));
    await expect(detectProvider('sk-0123456789abcdef0123456789abcdef', fetcher)).rejects.toThrow('No reconocimos esta API key');
  });
  it('distingue un fallo de red de una clave inválida', async () => {
    const fetcher = vi.fn(() => Promise.reject(new TypeError('network'))) as unknown as typeof fetch;
    await expect(detectProvider('gsk_abcdefghijklmnop', fetcher)).rejects.toMatchObject({ kind: 'network' });
  });
  it('rechaza una clave válida sin modelos de chat', async () => {
    const fetcher = f(() => reply(200, { data: [{ id: 'text-embedding-3-large' }] }));
    await expect(listModels('openai', 'sk-proj-abcdefghijk', fetcher)).rejects.toBeInstanceOf(ProviderError);
  });
  it('no filtra la clave en los mensajes de error del proveedor', async () => {
    const key = 'sk-proj-supersecretvalue123';
    const fetcher = f(() => reply(500, { error: { message: `Incorrect key ${key} provided` } }));
    const error = await listModels('openai', key, fetcher).then(() => new Error('debía fallar'), (caught: unknown) => caught as Error);
    expect(error.message).not.toContain(key);
    expect(error.message).toContain('•••');
  });
});

describe('Chat con modelos propios', () => {
  it('usa /chat/completions para proveedores compatibles con OpenAI', async () => {
    const fetcher = f(() => reply(200, { choices: [{ message: { content: ' Hola desde GPT ' } }] }));
    const text = await completeChat({ provider: 'openai', modelId: 'gpt-x', apiKey: 'sk-proj-abcdefgh', messages: [{ role: 'user', content: 'Hola' }] }, fetcher);
    expect(text).toBe('Hola desde GPT');
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer sk-proj-abcdefgh' });
    expect(JSON.parse(String(init.body))).toEqual({ model: 'gpt-x', messages: [{ role: 'user', content: 'Hola' }] });
  });
  it('usa el endpoint compatible de Gemini para chatear', async () => {
    const fetcher = f(() => reply(200, { choices: [{ message: { content: 'ok' } }] }));
    await completeChat({ provider: 'google', modelId: 'gemini-2.0-flash', apiKey: 'AIzaSyKey0000000000000000000000000000', messages: [{ role: 'user', content: 'Hi' }] }, fetcher);
    expect((fetcher.mock.calls[0] as [string])[0]).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  });
  it('usa /messages en Anthropic con max_tokens y turnos alternados', async () => {
    const fetcher = f(() => reply(200, { content: [{ type: 'text', text: 'Hola ' }, { type: 'text', text: 'mundo' }] }));
    const text = await completeChat({ provider: 'anthropic', modelId: 'claude-x', apiKey: 'sk-ant-abcdefgh', messages: [{ role: 'assistant', content: 'huérfano' }, { role: 'user', content: 'a' }, { role: 'user', content: 'b' }] }, fetcher);
    expect(text).toBe('Hola mundo');
    const body = JSON.parse(String((fetcher.mock.calls[0] as [string, RequestInit])[1].body));
    expect(body.max_tokens).toBeGreaterThan(0);
    expect(body.messages).toEqual([{ role: 'user', content: 'a\n\nb' }]);
  });
  it('propaga el error del proveedor con su estado', async () => {
    const fetcher = f(() => reply(429, { error: { message: 'Rate limit' } }));
    await expect(completeChat({ provider: 'openai', modelId: 'm', apiKey: 'sk-proj-abcdefgh', messages: [{ role: 'user', content: 'x' }] }, fetcher)).rejects.toThrow('(429): Rate limit');
  });
  it('alternateTurns descarta respuestas iniciales y fusiona repetidos', () => {
    expect(alternateTurns([{ role: 'assistant', content: 'x' }, { role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }])).toEqual([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }]);
  });

  it('emite fragmentos SSE de OpenAI sin perder espacios y solicita streaming', async () => {
    const encoder = new TextEncoder();
    const fetcher = f(() => new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of [
          'data: {"choices":[{"delta":{"content":"Hola"}}]}\n\n',
          'data: {"choices":[{"delta":{"content":" mundo"}}]}\n\ndata: [DONE]\n\n',
        ]) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }), { headers: { 'Content-Type': 'text/event-stream' } }));
    const deltas: string[] = [];
    await expect(streamChat({ provider: 'openai', modelId: 'gpt-x', apiKey: 'sk-proj-abcdefgh', messages: [{ role: 'user', content: 'Hola' }] }, text => deltas.push(text), fetcher)).resolves.toBe('Hola mundo');
    expect(deltas).toEqual(['Hola', ' mundo']);
    expect(JSON.parse(String((fetcher.mock.calls[0] as [string, RequestInit])[1].body))).toMatchObject({ stream: true });
  });

  it('interpreta los content_block_delta de Anthropic', async () => {
    const encoder = new TextEncoder();
    const fetcher = f(() => new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Claude"}}\n\nevent: message_stop\ndata: {"type":"message_stop"}\n\n'));
        controller.close();
      },
    }), { headers: { 'Content-Type': 'text/event-stream' } }));
    const deltas: string[] = [];
    await streamChat({ provider: 'anthropic', modelId: 'claude-x', apiKey: 'sk-ant-abcdefgh', messages: [{ role: 'user', content: 'Hola' }] }, text => deltas.push(text), fetcher);
    expect(deltas).toEqual(['Claude']);
  });

  it('reintenta sin streaming solo cuando el proveedor lo rechaza antes de emitir texto', async () => {
    let calls = 0;
    const fetcher = f(() => { calls += 1; return calls === 1 ? reply(400, { error: { message: 'Streaming unsupported' } }) : reply(200, { choices: [{ message: { content: 'Respuesta completa' } }] }); });
    const deltas: string[] = [];
    await expect(streamChatWithFallback({ provider: 'openai', modelId: 'gpt-x', apiKey: 'sk-proj-abcdefgh', messages: [{ role: 'user', content: 'Hola' }] }, text => deltas.push(text), fetcher)).resolves.toBe('Respuesta completa');
    expect(deltas).toEqual(['Respuesta completa']);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
