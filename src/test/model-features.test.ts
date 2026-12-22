import { describe, expect, it } from 'vitest';
import { claudeVersion, modelFeatures } from '@/lib/model-features';
import { streamChat } from '@/lib/model-gateway';

describe('búsqueda web y razonamiento', () => {
  it('reconoce la versión de Claude', () => {
    expect(claudeVersion('claude-3-7-sonnet-20250219')).toBe(3.7);
    expect(claudeVersion('claude-sonnet-4-20250514')).toBe(4);
    expect(claudeVersion('claude-opus-4-6')).toBe(4.6);
  });
  it('no ofrece nada en modelos sin soporte', async () => {
    expect(await modelFeatures('openai', 'gpt-4o')).toEqual({ web: false, reasoning: false });
  });
  it('separa los pensamientos de la respuesta y añade las fuentes', async () => {
    const events = [
      { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'Pienso' } },
      { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hola' } },
      { type: 'content_block_delta', delta: { type: 'citations_delta', citation: { url: 'https://example.com/a', title: 'Ejemplo' } } },
    ];
    let sent: Record<string, unknown> = {};
    const fake = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body));
      return new Response(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
    }) as unknown as typeof fetch;
    let thinking = '';
    const reply = await streamChat({ provider: 'anthropic', modelId: 'claude-opus-4-6', apiKey: 'sk-ant-test', messages: [{ role: 'user', content: 'x' }], web: true, reasoning: true, onThinking: text => { thinking += text; } }, () => undefined, fake);
    expect(thinking).toBe('Pienso');
    expect(reply).toBe('Hola\n\n**Fuentes**\n- [Ejemplo](https://example.com/a)');
    expect(sent['thinking']).toEqual({ type: 'adaptive', display: 'summarized' });
    expect(sent['tools']).toBeDefined();
  });
});
