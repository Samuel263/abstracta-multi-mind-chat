import { grokipediaQuery as topicOf } from './grokipedia';
import { formatWikipedia, type WikiArticle, type WikiLang } from './wikipedia';

// Wikimedia pide identificar la aplicación que consulta.
const HEADERS = { Accept: 'application/json', 'User-Agent': 'Abstract/1.0 (https://abstract24.vercel.app)' };
interface Query { query?: { search?: { title: string; snippet?: string }[]; pages?: { extract?: string }[] } }

async function api(lang: WikiLang, params: Record<string, string>, send: typeof fetch): Promise<Query> {
  const search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params });
  const response = await send(`https://${lang}.wikipedia.org/w/api.php?${search}`, { headers: HEADERS, signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error('Wikipedia no respondió.');
  return await response.json() as Query;
}

async function pageText(lang: WikiLang, title: string, send: typeof fetch) {
  try {
    const data = await api(lang, { prop: 'extracts', explaintext: '1', redirects: '1', titles: title }, send);
    return data.query?.pages?.[0]?.extract ?? '';
  } catch { return ''; /* Queda el extracto de la búsqueda. */ }
}

/** Artículos para el modelo: primero en español y, si no hay, en inglés. Nunca interrumpe el chat. */
export async function wikipediaContext(text: string, send: typeof fetch = fetch): Promise<string> {
  const query = topicOf(text);
  if (!query) return '';
  try {
    for (const lang of ['es', 'en'] as const) {
      const found = (await api(lang, { list: 'search', srsearch: query, srlimit: '3' }, send)).query?.search ?? [];
      if (!found.length) continue;
      // El primer artículo va completo (recortado); de los demás basta el extracto.
      const articles = await Promise.all(found.map(async (item, index): Promise<WikiArticle> => ({
        lang, title: item.title,
        text: (index === 0 && await pageText(lang, item.title, send)) || (item.snippet ?? '').replace(/<[^>]*>/g, ''),
      })));
      return formatWikipedia(articles);
    }
    return formatWikipedia([]);
  } catch { return formatWikipedia(null); }
}
