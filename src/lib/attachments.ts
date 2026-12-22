/**
 * Imágenes adjuntas. Viajan dentro del texto del mensaje como marcas `<<img:REF>>`,
 * donde REF es una ruta del bucket privado `attachments` o, si no está disponible
 * (o en modo incógnito), la propia imagen como data URL.
 */
export const MAX_IMAGES = 4;
/** Presupuesto de imágenes en línea por petición (Vercel corta los cuerpos en 4,5 MB). */
export const MAX_INLINE_CHARS = 3_000_000;
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const MARK = /<<img:(data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+|[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg)>>/g;

export function composeContent(text: string, images: string[]): string {
  return [text, ...images.map(ref => `<<img:${ref}>>`)].filter(Boolean).join('\n');
}

export function parseContent(content: string): { text: string; images: string[] } {
  const images = [...content.matchAll(MARK)].map(match => match[1]!);
  return { text: images.length ? content.replace(MARK, '').trim() : content, images };
}

/** Título o fragmento legible, sin las marcas de imagen. */
export function plainText(content: string): string {
  return parseContent(content).text || 'Imagen';
}

/** Conserva las imágenes más recientes que quepan en el presupuesto; las antiguas se quitan del historial. */
export function limitImages<T extends { content: string }>(turns: T[], maxImages = 8, maxChars = MAX_INLINE_CHARS): T[] {
  let count = 0;
  let chars = 0;
  const result: T[] = [];
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index]!;
    const { text, images } = parseContent(turn.content);
    const kept = images.filter(ref => {
      const size = ref.startsWith('data:') ? ref.length : 0;
      if (count >= maxImages || chars + size > maxChars) return false;
      count += 1; chars += size;
      return true;
    });
    result.unshift(kept.length === images.length ? turn : { ...turn, content: composeContent(text || '[imagen anterior]', kept) });
  }
  return result;
}
