import { describe, expect, it } from 'vitest';
import { streamChat } from '@/lib/model-gateway';

const sse = (events: unknown[]) => new Response(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });

describe('Estado de búsqueda web', () => {
  it('informa la consulta de Claude y avisa cuando termina', async () => {
    const seen: (string | null)[] = [];
    const fake = (async () => sse([
      { type: 'content_block_start', index: 0, content_block: { type: 'server_tool_use', name: 'web_search' } },
      { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"query":"río ' } },
      { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: 'Mapocho"}' } },
      { type: 'content_block_stop', index: 0 },
      { type: 'content_block_start', index: 1, content_block: { type: 'web_search_tool_result' } },
      { type: 'content_block_delta', index: 2, delta: { type: 'text_delta', text: 'Listo' } },
    ])) as unknown as typeof fetch;
    await streamChat({ provider: 'anthropic', modelId: 'claude-opus-4-6', apiKey: 'sk-ant-test', messages: [{ role: 'user', content: 'x' }], web: true, onSearch: query => seen.push(query) }, () => undefined, fake);
    expect(seen).toEqual(['', 'río Mapocho', null]);
  });
  it('informa la consulta que OpenRouter manda en reasoning_details', async () => {
    const seen: (string | null)[] = [];
    const fake = (async (url: string) => String(url).endsWith('/models')
      ? Response.json({ data: [{ id: 'test/model', supported_parameters: ['tools'] }] })
      : sse([
        { choices: [{ delta: { reasoning_details: [{ type: 'reasoning.server_tool_call', tool_name: 'openrouter:web_search', arguments: '{"query":"río Mapocho"}' }] } }] },
        { choices: [{ delta: { content: 'Listo' } }] },
      ])) as unknown as typeof fetch;
    await streamChat({ provider: 'openrouter', modelId: 'test/model', apiKey: 'sk-or-test', messages: [{ role: 'user', content: 'x' }], web: true, onSearch: query => seen.push(query) }, () => undefined, fake);
    expect(seen).toEqual(['', 'río Mapocho', null]);
  });
  it('usa la Responses API de OpenRouter para mostrar la consulta mientras busca', async () => {
    const seen: (string | null)[] = [];
    const urls: string[] = [];
    const fake = (async (url: string) => {
      urls.push(String(url));
      return String(url).endsWith('/models')
        ? Response.json({ data: [{ id: 'test/model', supported_parameters: ['tools'] }] })
        : sse([
          { type: 'response.output_item.added', item: { type: 'openrouter:web_search', status: 'in_progress' } },
          { type: 'response.output_item.done', item: { type: 'openrouter:web_search', action: { query: 'noticias Brasil' } } },
          { type: 'response.output_text.delta', delta: 'Listo' },
        ]);
    }) as unknown as typeof fetch;
    const reply = await streamChat({ provider: 'openrouter', modelId: 'test/model', apiKey: 'sk-or-test', messages: [{ role: 'user', content: 'x' }], web: true, onSearch: query => seen.push(query) }, () => undefined, fake);
    expect(reply).toBe('Listo');
    expect(seen).toEqual(['', '', 'noticias Brasil', null]);
    expect(urls.at(-1)).toMatch(/\/responses$/);
  });
});
