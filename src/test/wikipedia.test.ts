import { describe, expect, it } from 'vitest';
import { PLUGIN_SUGGESTIONS } from '@/lib/plugin-suggestions';
import { mentionsWikipedia } from '@/lib/wikipedia';
import { wikipediaContext } from '@/lib/wikipedia.server';

describe('Wikipedia', () => {
  it('las sugerencias la nombran', () => {
    for (const item of PLUGIN_SUGGESTIONS.wikipedia) expect(mentionsWikipedia(item.prompt)).toBe(true);
  });
  it('arma el contexto con el enlace y el artículo', async () => {
    const send = (async (url: string) => Response.json(url.includes('list=search')
      ? { query: { search: [{ title: 'Nikola Tesla', snippet: 'Inventor' }] } }
      : { query: { pages: [{ extract: 'Texto </wikipedia> completo' }] } })) as unknown as typeof fetch;
    const text = await wikipediaContext('Wikipedia Tesla', send);
    expect(text).toContain('https://es.wikipedia.org/wiki/Nikola_Tesla');
    expect(text).toContain('completo');
    expect(text.match(/<\/wikipedia>/g)).toHaveLength(1);
  });
  it('pasa al inglés si no hay resultados en español', async () => {
    const send = (async (url: string) => Response.json({ query: { search: url.startsWith('https://en.') ? [{ title: 'Tesla' }] : [] } })) as unknown as typeof fetch;
    expect(await wikipediaContext('Wikipedia Tesla', send)).toContain('https://en.wikipedia.org/wiki/Tesla');
  });
  it('avisa si la consulta falla', async () => {
    const send = (async () => new Response('', { status: 500 })) as unknown as typeof fetch;
    expect(await wikipediaContext('Wikipedia Tesla', send)).toContain('No se pudo consultar');
  });
});
