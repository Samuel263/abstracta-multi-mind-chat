import { formatDataset, type DatasetId, type Entry } from './datasets';
import { grokipediaQuery as topicOf } from './grokipedia';

// Las APIs piden identificar la aplicación que consulta.
const HEADERS = { 'User-Agent': 'Abstract/1.0 (https://abstract24.vercel.app)' };

async function get(url: string, send: typeof fetch) {
  const response = await send(url, { headers: HEADERS, signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error('La fuente no respondió.');
  return response;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (xml: string) => xml.replace(/<[^>]*>/g, '')
  .replace(/&(#x?[\da-f]+|\w+);/gi, (all, code: string) => {
    if (code[0] !== '#') return ENTITIES[code] ?? all;
    const point = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point <= 0x10ffff ? String.fromCodePoint(point) : all;
  })
  .replace(/\s+/g, ' ').trim();
const tags = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map(match => match[1]!);
const first = (xml: string, tag: string) => plain(tags(xml, tag)[0] ?? '');

async function arxiv(query: string, send: typeof fetch): Promise<Entry[]> {
  const terms = query.split(/\s+/).map(word => `all:${word}`).join(' AND ');
  const params = new URLSearchParams({ search_query: terms, max_results: '4', sortBy: 'relevance' });
  const xml = await (await get(`https://export.arxiv.org/api/query?${params}`, send)).text();
  return tags(xml, 'entry').map(entry => ({
    title: first(entry, 'title'), url: first(entry, 'id').replace(/^http:/, 'https:'),
    text: `${tags(entry, 'name').slice(0, 5).map(plain).join(', ')} (${first(entry, 'published').slice(0, 4)})\n${first(entry, 'summary')}`,
  }));
}

async function pubmed(query: string, send: typeof fetch): Promise<Entry[]> {
  const base = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
  const search = new URLSearchParams({ db: 'pubmed', term: query, retmax: '4', retmode: 'json', sort: 'relevance' });
  const found = await (await get(`${base}/esearch.fcgi?${search}`, send)).json() as { esearchresult?: { idlist?: string[] } };
  const ids = found.esearchresult?.idlist ?? [];
  if (!ids.length) return [];
  const params = new URLSearchParams({ db: 'pubmed', id: ids.join(','), retmode: 'xml' });
  const xml = await (await get(`${base}/efetch.fcgi?${params}`, send)).text();
  return tags(xml, 'PubmedArticle').map(article => ({
    title: first(article, 'ArticleTitle'), url: `https://pubmed.ncbi.nlm.nih.gov/${first(article, 'PMID')}/`,
    text: `${first(article, 'Title')} (${first(tags(article, 'PubDate')[0] ?? '', 'Year')})\n${tags(article, 'AbstractText').map(plain).join(' ')}`,
  }));
}

interface Book { key?: string; title?: string; author_name?: string[]; first_publish_year?: number; edition_count?: number }

async function openlibrary(query: string, send: typeof fetch): Promise<Entry[]> {
  const params = new URLSearchParams({ q: query, limit: '5', fields: 'key,title,author_name,first_publish_year,edition_count' });
  const { docs = [] } = await (await get(`https://openlibrary.org/search.json?${params}`, send)).json() as { docs?: Book[] };
  return docs.filter(book => book.key && book.title).map(book => ({
    title: book.title!, url: `https://openlibrary.org${book.key}`,
    text: `Autores: ${book.author_name?.slice(0, 5).join(', ') ?? 'sin datos'}. Primera publicación: ${book.first_publish_year ?? 'sin datos'}. Ediciones: ${book.edition_count ?? 'sin datos'}.`,
  }));
}

// Sin signos: ambos buscadores interpretan `:`, `/` o comillas sueltas como sintaxis.
const words = (query: string) => query.replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();

interface Article { title?: string; abstract?: string; year?: string; journal?: { title?: string }; author?: { name?: string }[] }

async function doaj(query: string, send: typeof fetch): Promise<Entry[]> {
  const url = `https://doaj.org/api/search/articles/${encodeURIComponent(words(query))}?pageSize=4`;
  const { results = [] } = await (await get(url, send)).json() as { results?: { id: string; bibjson?: Article }[] };
  return results.filter(item => item.bibjson?.title).map(({ id, bibjson }) => ({
    title: bibjson!.title!, url: `https://doaj.org/article/${id}`,
    text: `${bibjson!.author?.slice(0, 5).map(a => a.name).join(', ') ?? 'sin autores'}. ${bibjson!.journal?.title ?? ''} (${bibjson!.year ?? 'sin año'})\n${bibjson!.abstract ?? ''}`,
  }));
}

interface Deposit { id: number; metadata?: { title?: string; description?: string; publication_date?: string; creators?: { name?: string }[] } }

async function zenodo(query: string, send: typeof fetch): Promise<Entry[]> {
  const params = new URLSearchParams({ q: words(query), size: '4' });
  const { hits } = await (await get(`https://zenodo.org/api/records?${params}`, send)).json() as { hits?: { hits?: Deposit[] } };
  return (hits?.hits ?? []).filter(item => item.metadata?.title).map(({ id, metadata }) => ({
    title: metadata!.title!, url: `https://zenodo.org/records/${id}`,
    text: `${metadata!.creators?.slice(0, 5).map(a => a.name).join(', ') ?? 'sin autores'} (${metadata!.publication_date?.slice(0, 4) ?? 'sin año'})\n${plain(metadata!.description ?? '')}`,
  }));
}

async function wikidata(query: string, send: typeof fetch): Promise<Entry[]> {
  const params = new URLSearchParams({ action: 'wbsearchentities', search: query, language: 'es', uselang: 'es', limit: '5', format: 'json' });
  const { search } = await (await get(`https://www.wikidata.org/w/api.php?${params}`, send)).json() as { search?: { id: string; label?: string; description?: string }[] };
  if (!search) throw new Error('La fuente no respondió.');
  return search.map(item => ({ title: item.label ?? item.id, url: `https://www.wikidata.org/wiki/${item.id}`, text: item.description ?? 'Sin descripción.' }));
}

const SOURCES = { arxiv, pubmed, openlibrary, doaj, zenodo, wikidata };

/** Resultados para el modelo. Nunca interrumpe el chat. */
export async function datasetContext(id: DatasetId, text: string, send: typeof fetch = fetch): Promise<string> {
  // El nombre de la fuente no es parte del tema.
  const query = topicOf(text.replace(/\b(arxiv|pubmed|open\s?library|doaj|zenodo|wikidata)\b/gi, ' '));
  if (!query) return '';
  try { return formatDataset(id, await SOURCES[id](query, send)); }
  catch { return formatDataset(id, null); }
}
