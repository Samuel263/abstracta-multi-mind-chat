import { describe, expect, it } from 'vitest';
import { birthdaySchema, demoReply, demoMessageRows, needsBirthday, registrationReady } from '@/lib/chat-rules';

describe('Personal workspace rules', () => {
  it('stores the user message before its programmed reply', () => {
    const rows = demoMessageRows('chat', 'owner', 'Hola', 1000);
    expect(rows.map(row => row.role)).toEqual(['user', 'assistant']);
    expect(rows[0]?.created_at).toBe('1970-01-01T00:00:01.000Z');
    expect(rows[1]?.created_at).toBe('1970-01-01T00:00:01.001Z');
  });
  it('asks for birthday only until the profile has one', () => {
    expect(needsBirthday(null)).toBe(true);
    expect(needsBirthday('1998-06-12')).toBe(false);
  });
  it('accepts a real birthday and rejects impossible or future dates', () => {
    expect(birthdaySchema.safeParse('1998-06-12').success).toBe(true);
    expect(birthdaySchema.safeParse('1998-02-30').success).toBe(false);
    expect(birthdaySchema.safeParse('2999-01-01').success).toBe(false);
  });
  it('returns predetermined demo answers, never an actual model result', () => {
    expect(demoReply('Hola')).toBe('¡Hola! Soy Abstract en modo de prueba. Podemos conversar para probar la interfaz; mis respuestas están programadas.');
    expect(demoReply('Calcula algo')).toBe('He recibido tu mensaje. Esta es una respuesta programada de prueba: no estoy conectado a un modelo de IA real.');
  });
  it('allows registration once personal account tables are available', () => {
    expect(registrationReady).toBe(true);
  });
});
