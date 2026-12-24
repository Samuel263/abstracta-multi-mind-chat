import { describe, expect, it } from 'vitest';
import { dayPart, firstName, greetingsFor, pickGreeting } from '@/lib/greetings';

describe('Saludos según la hora', () => {
  it.each([[5, 'morning'], [11, 'morning'], [12, 'afternoon'], [17, 'afternoon'], [18, 'evening'], [21, 'evening'], [22, 'late-night'], [0, 'late-night'], [4, 'late-night']])('a las %i h es %s', (hour, part) => {
    expect(dayPart(hour)).toBe(part);
  });
  it('mañana: incluye los saludos de Claude adaptados a Abstract', () => {
    const list = greetingsFor('morning');
    expect(list).toEqual(expect.arrayContaining(['Buenos días', 'Buenos días, {name}', '¿Hora de un café y Abstract?']));
  });
  it('tarde y noche tienen sus propios saludos, y "búho nocturno" solo de madrugada', () => {
    expect(greetingsFor('afternoon')).toEqual(expect.arrayContaining(['Buenas tardes', 'Buenas tardes, {name}']));
    expect(greetingsFor('evening')).toEqual(expect.arrayContaining(['Buenas noches', 'Buenas noches, {name}', '¿Qué tal tu día?', '¿Qué tal tu día, {name}?']));
    expect(greetingsFor('evening')).not.toContain('Hola, búho nocturno');
    expect(greetingsFor('late-night')).toContain('Hola, búho nocturno');
    expect(greetingsFor('late-night')).toContain('¿Qué tienes en mente esta noche?');
  });
  it('reemplaza {name} por el nombre de pila', () => {
    const seen = new Set(Array.from({ length: 40 }, (_, index) => pickGreeting({ hour: 8, name: 'Samuel Cáceres', random: () => index / 40 })));
    expect(seen.has('Buenos días, Samuel')).toBe(true);
    expect([...seen].some(text => text.includes('{name}') || text.includes('Cáceres'))).toBe(false);
  });
  it('sin nombre usable (desactivado, vacío o "Usuario") solo usa saludos sin nombre', () => {
    for (const input of [{ showName: false, name: 'Ana' }, { name: '' }, { name: 'Usuario' }, { name: undefined }]) {
      for (let index = 0; index < 20; index += 1) {
        const text = pickGreeting({ hour: 20, ...input, random: () => index / 20 });
        expect(text).not.toContain('{name}');
        expect(text).not.toContain('Ana');
        expect(text).not.toContain('Usuario');
      }
    }
  });
  it('no repite el saludo anterior mientras haya otros', () => {
    for (let index = 0; index < 30; index += 1) expect(pickGreeting({ hour: 9, name: 'Ana', avoid: 'Buenos días', random: () => index / 30 })).not.toBe('Buenos días');
  });
  it('siempre devuelve algo, incluso con random en el borde', () => {
    expect(pickGreeting({ hour: 15, name: 'Ana', random: () => 0.999999 })).toBeTruthy();
    expect(firstName('  Ana María ')).toBe('Ana');
  });
});
