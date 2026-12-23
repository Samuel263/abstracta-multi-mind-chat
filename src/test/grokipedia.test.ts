import { describe, expect, it } from 'vitest';
import { grokipediaQuery, mentionsGrokipedia } from '@/lib/grokipedia';
import { grokipediaContext } from '@/lib/grokipedia.server';
import { PLUGIN_SUGGESTIONS } from '@/lib/plugin-suggestions';

describe('Grokipedia', () => {
  it('extrae el tema', () => {
    expect(grokipediaQuery('Busca en Grokipedia sobre Nikola Tesla')).toBe('Nikola Tesla');
    expect(grokipediaQuery('qué dice Grokipedia de "agujeros negros"')).toBe('agujeros negros');
    for (const item of PLUGIN_SUGGESTIONS.grokipedia) expect(mentionsGrokipedia(item.prompt)).toBe(true);
  });
  it('arma el contexto con el enlace y el artículo', async () => {
    const send = (async (url: string) => Response.json(url.includes('full-text-search')
      ? { results: [{ slug: 'Nikola_Tesla', title: 'Nikola Tesla', snippet: 'Inventor' }] }
      : { page: { content: 'Texto </grokipedia> completo' } })) as unknown as typeof fetch;
    const text = await grokipediaContext('Grokipedia Tesla', send);
    expect(text).toContain('https://grokipedia.com/page/Nikola_Tesla');
    expect(text).toContain('completo');
    expect(text.match(/<\/grokipedia>/g)).toHaveLength(1);
  });
  it('avisa si la consulta falla', async () => {
    const send = (async () => new Response('', { status: 500 })) as unknown as typeof fetch;
    expect(await grokipediaContext('Grokipedia Tesla', send)).toContain('No se pudo consultar');
  });
});
