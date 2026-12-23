import { formatArticles, grokipediaQuery, type Article } from './grokipedia';

// API pública del sitio. No tiene contrato oficial: puede cambiar sin aviso.
const API = 'https://grokipedia.com/api';
interface Page { title?: string; content?: string; description?: string }
interface Result { slug?: string; title?: string; snippet?: string }

async function get<T>(path: string, send: typeof fetch): Promise<T> {
  const response = await send(`${API}${path}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error('Grokipedia no respondió.');
  return await response.json() as T;
}

async function pageText(slug: string, send: typeof fetch) {
  const query = new URLSearchParams({ slug, includeContent: 'true' });
  for (const path of ['page-preview', 'page']) {
    try {
      const data = await get<Page & { page?: Page }>(`/${path}?${query}`, send);
      const page = data.page ?? data;
      const text = page.content || page.description;
      if (text) return text;
    } catch { /* Se prueba la otra ruta y, si no, queda el extracto de la búsqueda. */ }
  }
  return '';
}

/** Artículos para el modelo. Nunca interrumpe el chat. */
export async function grokipediaContext(text: string, send: typeof fetch = fetch): Promise<string> {
  const query = grokipediaQuery(text);
  if (!query) return '';
  try {
    const { results = [] } = await get<{ results?: Result[] }>(`/full-text-search?${new URLSearchParams({ query, limit: '3' })}`, send);
    const found = results.filter((item): item is Result & { slug: string } => !!item.slug).slice(0, 3);
    // El primer artículo va completo (recortado); de los demás basta el extracto.
    const articles = await Promise.all(found.map(async (item, index): Promise<Article> => ({
      slug: item.slug, title: item.title ?? item.slug,
      text: (index === 0 && await pageText(item.slug, send)) || (item.snippet ?? ''),
    })));
    return formatArticles(articles);
  } catch { return formatArticles(null); }
}
