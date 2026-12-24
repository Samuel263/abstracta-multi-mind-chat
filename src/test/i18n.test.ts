import { describe, expect, it } from 'vitest';
import { applyLang, detectLang, LANGUAGES, t } from '@/lib/i18n';
import { ROWS } from '@/lib/i18n-dictionary';

describe('Idiomas', () => {
  it('usa el idioma del navegador y, si no está, inglés', () => {
    expect(detectLang(['pt-BR'])).toBe('pt');
    expect(detectLang(['ja-JP', 'fr'])).toBe('fr');
    expect(detectLang(['ja-JP'])).toBe('en');
  });
  it('cada fila tiene todos los idiomas', () => {
    for (const row of ROWS.trim().split('\n')) expect(row.split('|').filter(Boolean), row).toHaveLength(LANGUAGES.length);
  });
  it('traduce y deja igual lo que no conoce', () => {
    applyLang('en');
    expect(t('Ajustes')).toBe('Settings');
    expect(t('texto sin traducir')).toBe('texto sin traducir');
    applyLang('es');
  });
});
