import { describe, expect, it } from 'vitest';
import { cleanTitle, titlePrompt } from '@/lib/chat-title';

describe('chat title cleanup', () => {
  it('keeps a plain title', () => {
    expect(cleanTitle('Agregar modo oscuro')).toBe('Agregar modo oscuro');
  });
  it('strips quotes, labels, markdown and the final period', () => {
    expect(cleanTitle('"Receta de lasaña vegetariana."')).toBe('Receta de lasaña vegetariana');
    expect(cleanTitle('Título: **Plan de viaje a Chile**')).toBe('Plan de viaje a Chile');
    expect(cleanTitle('# Depurar un error de React')).toBe('Depurar un error de React');
  });
  it('uses the first non-empty line only', () => {
    expect(cleanTitle('\n\nResumen de contrato\nPorque el usuario pidió...')).toBe('Resumen de contrato');
  });
  it('caps the length and rejects empty answers', () => {
    expect(cleanTitle('x'.repeat(200))?.length).toBeLessThanOrEqual(50);
    expect(cleanTitle('   \n  ')).toBeNull();
    expect(cleanTitle('""')).toBeNull();
  });
  it('builds the prompt from the first exchange only', () => {
    const prompt = titlePrompt([{ role: 'user', content: 'Hola, ayúdame con SQL' }, { role: 'assistant', content: 'Claro' }, { role: 'user', content: 'tercero' }]);
    expect(prompt).toContain('Usuario: Hola, ayúdame con SQL');
    expect(prompt).toContain('Asistente: Claro');
    expect(prompt).not.toContain('tercero');
  });
});
