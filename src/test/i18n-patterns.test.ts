import { describe, expect, it } from 'vitest';
import { applyLang, t } from '@/lib/i18n';
import { ROWS } from '@/lib/i18n-dictionary';
describe('Traducción', () => {
  it('traduce textos con partes variables y mensajes anidados', () => {
    applyLang('en');
    expect(t('Opciones de Gmail')).toBe('Gmail options');
    expect(t('Groq rechazó la API key. Probando con OpenAI…')).toBe('Groq rejected the API key. Trying OpenAI…');
    expect(t('Pensó durante 3 segundos')).toBe('Thought for 3 seconds');
    applyLang('es');
  });
  it('cada traducción conserva sus variables', () => {
    const vars = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    for (const row of ROWS.trim().split('\n')) { const [key, ...rest] = row.split('|'); for (const cell of rest) expect(vars(cell), row).toBe(vars(key!)); }
  });
});
