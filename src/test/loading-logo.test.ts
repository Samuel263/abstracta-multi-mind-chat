import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('logo de la pantalla de carga', () => {
  it('usa una máscara sin fondo, separada del favicon', () => {
    expect(readFileSync('src/styles.css', 'utf8')).toContain('mask:url(/logo-mask.svg?v=2)');
    expect(readFileSync('public/logo-mask.svg', 'utf8')).not.toContain('<rect');
  });
});
