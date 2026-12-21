import { describe, expect, it } from 'vitest';
import { alreadySaved } from '@/lib/stopped-reply.server';

describe('respuesta detenida', () => {
  const rows = [{ role: 'assistant', content: 'Hola, ¿qué tal?' }, { role: 'user', content: 'Saluda' }];
  it('no duplica si el servidor ya guardó la respuesta completa', () => {
    expect(alreadySaved(rows, 'Saluda', 'Hola, ¿qué')).toBe(true);
  });
  it('guarda cuando el último intercambio es otro', () => {
    expect(alreadySaved(rows, 'Continúa', 'Hola')).toBe(false);
    expect(alreadySaved(rows, 'Saluda', 'Buenas')).toBe(false);
    expect(alreadySaved([], 'Saluda', 'Hola')).toBe(false);
  });
});
