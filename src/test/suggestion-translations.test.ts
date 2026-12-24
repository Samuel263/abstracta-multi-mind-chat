import { describe, expect, it } from 'vitest';
import { HOME_SUGGESTIONS } from '@/lib/home-suggestions';
import { ROWS } from '@/lib/i18n-dictionary';
import { PLUGIN_SUGGESTIONS } from '@/lib/plugin-suggestions';

const rows = new Map(ROWS.trim().split('\n').map(row => [row.split('|')[0]!, row.split('|')] as const));
/** Nombres propios: se escriben igual en todos los idiomas. */
const NAMES = new Set(['Chile', 'Marie Curie', 'Pablo Neruda', 'Gabriela Mistral', 'Startups', 'Embeddings']);

describe('Traducción de las sugerencias del inicio', () => {
  it('cubre títulos y prompts sin repetir el inglés en los demás idiomas', () => {
    const texts = [...HOME_SUGGESTIONS, ...Object.values(PLUGIN_SUGGESTIONS).flat()].flatMap(item => [item.title, item.prompt]);
    const pending = texts.filter(text => {
      if (NAMES.has(text)) return false;
      const cells = rows.get(text);
      return cells?.length !== 6 || cells.slice(2).filter(cell => cell === cells[1]).length >= 3;
    });
    expect(pending).toEqual([]);
  });
});
