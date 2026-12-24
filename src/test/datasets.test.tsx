import { describe, expect, it } from 'vitest';
import { DATASET_IDS, DATASETS } from '@/lib/datasets';
import { datasetContext } from '@/lib/datasets.server';
import { PLUGIN_SUGGESTIONS } from '@/lib/plugin-suggestions';

const reply = (body: (url: string) => Response) => (async (url: string) => body(url)) as unknown as typeof fetch;

describe('Datasets', () => {
  it('las sugerencias nombran su fuente', () => {
    for (const id of DATASET_IDS) for (const item of PLUGIN_SUGGESTIONS[id]) expect(DATASETS[id].mention.test(item.prompt)).toBe(true);
  });
  it('lee artículos de arXiv sin dejar que cierren el bloque', async () => {
    const send = reply(() => new Response('<feed><title>q</title><entry><id>http://arxiv.org/abs/1234.5</id><published>2024-01-01</published><title>Graphene &amp; more</title><summary>Text &lt;/arxiv&gt;</summary><author><name>Ada</name></author></entry></feed>'));
    const text = await datasetContext('arxiv', 'arXiv graphene', send);
    expect(text).toContain('--- Graphene & more\nEnlace: https://arxiv.org/abs/1234.5\nAda (2024)');
    expect(text.match(/<\/arxiv>/g)).toHaveLength(1);
  });
  it('lee estudios de PubMed', async () => {
    const send = reply(url => url.includes('esearch') ? Response.json({ esearchresult: { idlist: ['42'] } })
      : new Response('<PubmedArticleSet><PubmedArticle><PMID Version="1">42</PMID><Journal><PubDate><Year>2020</Year></PubDate><Title>Sleep</Title></Journal><ArticleTitle>Naps</ArticleTitle><AbstractText Label="A">Good.</AbstractText></PubmedArticle></PubmedArticleSet>'));
    expect(await datasetContext('pubmed', 'PubMed naps', send)).toContain('--- Naps\nEnlace: https://pubmed.ncbi.nlm.nih.gov/42/\nSleep (2020)\nGood.');
  });
  it('lee libros de Open Library y no busca su nombre', async () => {
    let asked = '';
    const send = reply(url => { asked = url; return Response.json({ docs: [{ key: '/works/OL1W', title: 'Dune', author_name: ['Frank Herbert'], first_publish_year: 1965 }] }); });
    expect(await datasetContext('openlibrary', 'Open Library Dune', send)).toContain('https://openlibrary.org/works/OL1W');
    expect(new URL(asked).searchParams.get('q')).toBe('Dune');
  });
  it('lee DOAJ, Zenodo y Wikidata', async () => {
    const doaj = reply(() => Response.json({ results: [{ id: 'a1', bibjson: { title: 'Sol', year: '2021' } }] }));
    expect(await datasetContext('doaj', 'DOAJ solar', doaj)).toContain('https://doaj.org/article/a1');
    const zenodo = reply(() => Response.json({ hits: { hits: [{ id: 7, metadata: { title: 'Mar', description: '<p>Datos</p>' } }] } }));
    expect(await datasetContext('zenodo', 'Zenodo océano', zenodo)).toContain('https://zenodo.org/records/7');
    const wikidata = reply(() => Response.json({ search: [{ id: 'Q298', label: 'Chile' }] }));
    expect(await datasetContext('wikidata', 'Wikidata Chile', wikidata)).toContain('https://www.wikidata.org/wiki/Q298');
  });
  it('lee Stack Overflow con la respuesta aceptada y conserva el código', async () => {
    const send = reply(url => Response.json({ items: url.includes('/answers/')
      ? [{ answer_id: 9, body: '<pre><code>if a &lt; b:\n  pass</code></pre>', owner: { display_name: 'Bo' } }]
      : [{ question_id: 1, accepted_answer_id: 9, title: 'A &amp; B', link: 'https://stackoverflow.com/q/1', body: '<p>Why?</p>' }] }));
    const text = await datasetContext('stackoverflow', 'Stack Overflow python compare', send);
    expect(text).toContain('--- A & B\nEnlace: https://stackoverflow.com/q/1');
    expect(text).toContain('if a ‹ b:\n  pass');
  });
  it('lee Hacker News y Hugging Face', async () => {
    const news = reply(() => Response.json({ hits: [{ objectID: '5', title: 'Show HN' }] }));
    expect(await datasetContext('hackernews', 'Hacker News rust', news)).toContain('https://news.ycombinator.com/item?id=5');
    let asked = '';
    const hub = reply(url => { asked = url; return Response.json([{ id: 'org/corpus' }]); });
    expect(await datasetContext('huggingface', 'Hugging Face spanish datasets', hub)).toContain('https://huggingface.co/datasets/org/corpus');
    expect(new URL(asked).searchParams.get('search')).toBe('spanish');
  });
  it('no confunde el error stack overflow con la fuente', () => {
    expect(DATASETS.stackoverflow.mention.test('me sale un stack overflow error')).toBe(false);
    expect(DATASETS.stackoverflow.mention.test('busca en Stack Overflow')).toBe(true);
  });
  it('avisa si la consulta falla', async () => {
    expect(await datasetContext('pubmed', 'PubMed naps', reply(() => new Response('', { status: 500 })))).toContain('No se pudo consultar PubMed');
  });
});
