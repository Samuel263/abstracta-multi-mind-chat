import { describe, expect, it, vi } from 'vitest';
import { streamWithFailover, failureReason, type ModelCandidate } from '@/lib/model-failover';
import { ProviderError } from '@/lib/model-gateway';
import type { ProviderId } from '@/lib/model-providers';

const messages = [{ role: 'user' as const, content: 'Hola' }];
function candidate(id: string, provider: ProviderId, name = id): ModelCandidate {
  return { id, name, provider, load: async () => ({ provider, modelId: `${id}-model`, apiKey: `key-${id}-0000` }) };
}
function sse(...chunks: string[]) {
  const encoder = new TextEncoder();
  return new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      for (const text of chunks) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`));
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
  }), { headers: { 'Content-Type': 'text/event-stream' } });
}
function failing(status: number, message = 'fallo') { return new Response(JSON.stringify({ error: { message } }), { status, headers: { 'Content-Type': 'application/json' } }); }
function router(routes: Record<string, () => Response>) {
  return vi.fn((url: string | URL | Request) => {
    const target = String(url);
    const match = Object.keys(routes).find(prefix => target.startsWith(prefix));
    return Promise.resolve(match ? routes[match]!() : failing(500, 'sin ruta'));
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}
const OPENAI = 'https://api.openai.com', GOOGLE = 'https://generativelanguage.googleapis.com', GROQ = 'https://api.groq.com';
function events() {
  const log = { deltas: [] as string[], resets: 0, switches: [] as { from: string; to: string; reason: string }[] };
  return { log, events: { onDelta: (t: string) => log.deltas.push(t), onReset: () => { log.resets += 1; }, onSwitch: (i: { from: string; to: string; reason: string }) => log.switches.push(i) } };
}

describe('Cambio automático de proveedor cuando un modelo falla', () => {
  it('no cambia nada si el modelo elegido responde', async () => {
    const { log, events: ev } = events();
    const fetcher = router({ [OPENAI]: () => sse('Hola', ' mundo') });
    const result = await streamWithFailover({ primary: candidate('a', 'openai'), fallbacks: [candidate('b', 'google')], messages, events: ev }, fetcher);
    expect(result).toMatchObject({ reply: 'Hola mundo', usedId: 'a' });
    expect(log.switches).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('pasa al otro proveedor del usuario cuando el primero devuelve un error', async () => {
    const { log, events: ev } = events();
    const fetcher = router({ [OPENAI]: () => failing(429, 'quota'), [GOOGLE]: () => sse('Desde Google') });
    const result = await streamWithFailover({ primary: candidate('a', 'openai', 'Mi GPT'), fallbacks: [candidate('b', 'google', 'Mi Gemini')], messages, events: ev }, fetcher);
    expect(result).toMatchObject({ reply: 'Desde Google', usedId: 'b', usedName: 'Mi Gemini' });
    expect(log.switches).toEqual([{ from: 'Mi GPT', to: 'Mi Gemini', reason: 'alcanzó su límite de uso' }]);
    expect(log.deltas).toEqual(['Desde Google']);
    expect(log.resets).toBe(0);
  });

  it('descarta el texto parcial del modelo que se cortó a mitad de respuesta', async () => {
    const { log, events: ev } = events();
    const broken = () => new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Parcial' } }] })}\n\n`));
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ error: { message: 'cortado' } })}\n\n`));
        controller.close();
      },
    }), { headers: { 'Content-Type': 'text/event-stream' } });
    const fetcher = router({ [OPENAI]: broken, [GOOGLE]: () => sse('Completa') });
    const result = await streamWithFailover({ primary: candidate('a', 'openai'), fallbacks: [candidate('b', 'google')], messages, events: ev }, fetcher);
    expect(result.reply).toBe('Completa');
    expect(log.resets).toBe(1);
    expect(log.deltas).toEqual(['Parcial', 'Completa']);
  });

  it('prefiere otro proveedor y omite los que rechazaron la API key', async () => {
    const { log, events: ev } = events();
    const fetcher = router({ [OPENAI]: () => failing(401, 'bad key'), [GROQ]: () => sse('Desde Groq') });
    const result = await streamWithFailover({
      primary: candidate('a', 'openai', 'GPT uno'),
      fallbacks: [candidate('b', 'openai', 'GPT dos'), candidate('c', 'groq', 'Groq')],
      messages, events: ev,
    }, fetcher);
    expect(result.usedId).toBe('c');
    expect(log.switches).toEqual([{ from: 'GPT uno', to: 'Groq', reason: 'rechazó la API key' }]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('prueba otro modelo del mismo proveedor si el fallo no es de la clave', async () => {
    const { events: ev } = events();
    const fetcher = router({ [OPENAI]: (() => { let calls = 0; return () => { calls += 1; return calls === 1 ? failing(404, 'model not found') : sse('Otro modelo'); }; })() });
    const result = await streamWithFailover({ primary: candidate('a', 'openai'), fallbacks: [candidate('b', 'openai')], messages, events: ev }, fetcher);
    expect(result).toMatchObject({ reply: 'Otro modelo', usedId: 'b' });
  });

  it('resume los fallos cuando ningún modelo responde', async () => {
    const { events: ev } = events();
    const fetcher = router({ [OPENAI]: () => failing(500, 'caído'), [GOOGLE]: () => failing(503, 'saturado') });
    const run = streamWithFailover({ primary: candidate('a', 'openai', 'GPT'), fallbacks: [candidate('b', 'google', 'Gemini')], messages, events: ev }, fetcher);
    await expect(run).rejects.toThrow('Ningún modelo pudo responder (GPT, Gemini)');
    await expect(run).rejects.toThrow(/saturado/);
  });

  it('con un solo modelo conserva el error original', async () => {
    const { events: ev } = events();
    const fetcher = router({ [OPENAI]: () => failing(429, 'quota') });
    await expect(streamWithFailover({ primary: candidate('a', 'openai'), fallbacks: [], messages, events: ev }, fetcher)).rejects.toThrow('quota');
  });

  it('cuenta como fallo una respuesta vacía y limita los intentos', async () => {
    const { log, events: ev } = events();
    const fetcher = router({ [OPENAI]: () => sse(''), [GOOGLE]: () => sse('Con texto') });
    const result = await streamWithFailover({ primary: candidate('a', 'openai'), fallbacks: [candidate('b', 'google')], messages, events: ev }, fetcher);
    expect(result.usedId).toBe('b');
    expect(log.switches[0]?.reason).toBe('no devolvió texto');
    const many = ['b', 'c', 'd', 'e', 'f'].map((id, index) => candidate(id, (['google', 'groq', 'mistral', 'xai', 'cerebras'] as const)[index]!));
    const down = vi.fn(() => Promise.resolve(failing(500))) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
    await expect(streamWithFailover({ primary: candidate('a', 'openai'), fallbacks: many, messages, events: events().events }, down)).rejects.toThrow();
    expect(down).toHaveBeenCalledTimes(4);
  });

  it('un modelo cuya clave no se puede descifrar no bloquea el cambio', async () => {
    const { log, events: ev } = events();
    const broken: ModelCandidate = { id: 'a', name: 'Roto', provider: 'openai', load: () => Promise.reject(new Error('No se pudo abrir la credencial')) };
    const result = await streamWithFailover({ primary: broken, fallbacks: [candidate('b', 'google')], messages, events: ev }, router({ [GOOGLE]: () => sse('Ok') }));
    expect(result.reply).toBe('Ok');
    expect(log.switches[0]).toMatchObject({ from: 'Roto', to: 'b', reason: 'falló' });
  });

  it('no gasta otros modelos si el cliente ya se fue', async () => {
    const { events: ev } = events();
    const fetcher = router({ [OPENAI]: () => failing(500), [GOOGLE]: () => sse('x') });
    await expect(streamWithFailover({ primary: candidate('a', 'openai'), fallbacks: [candidate('b', 'google')], messages, events: { ...ev, isCancelled: () => true } }, fetcher)).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe('Motivos de fallo', () => {
  it('traduce cada tipo de error sin exponer detalles del proveedor', () => {
    expect(failureReason(new ProviderError('x', 'network'))).toBe('no se pudo conectar');
    expect(failureReason(new ProviderError('x', 'other', 503))).toBe('tuvo un error del servidor');
    expect(failureReason(new ProviderError('x', 'other', 402))).toBe('se quedó sin crédito');
    expect(failureReason(new Error('boom'))).toBe('falló');
  });
});
