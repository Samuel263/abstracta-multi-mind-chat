import { t } from './i18n';

/** Saludos de la pantalla de inicio, según la hora local. `{name}` se reemplaza por el nombre de pila. */
const MORNING = ['Buenos días', 'Buenos días, {name}', 'Buen día, {name}', '¿Hora de un café y Abstract?', 'Arriba y con ganas, {name}'];
const AFTERNOON = ['Buenas tardes', 'Buenas tardes, {name}', '¿Qué tal la tarde, {name}?', 'Espero que tengas una buena tarde'];
const EVENING = ['Buenas noches', 'Buenas noches, {name}', 'Qué gusto verte', 'Qué gusto verte, {name}', '¿Qué tal tu día?', '¿Qué tal tu día, {name}?', '¿Qué tienes en mente esta noche?'];
const LATE_NIGHT_EXTRA = ['Hola, búho nocturno'];

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'late-night';

export function dayPart(hour: number): DayPart {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 22 || hour < 5) return 'late-night';
  return 'evening';
}

export function greetingsFor(part: DayPart): string[] {
  if (part === 'morning') return MORNING;
  if (part === 'afternoon') return AFTERNOON;
  return part === 'late-night' ? [...EVENING, ...LATE_NIGHT_EXTRA] : EVENING;
}

/** Nombre de pila, o null si no hay uno real (vacío o el "Usuario" por defecto de las cuentas nuevas). */
export function firstName(displayName: string | undefined): string | null {
  const first = (displayName ?? '').trim().split(/\s+/)[0] ?? '';
  return first && first.toLowerCase() !== 'usuario' ? first : null;
}

export interface GreetingInput {
  hour: number;
  name?: string | undefined;
  /** Si es false, solo se usan saludos sin nombre. */
  showName?: boolean;
  /** Saludo anterior, para no repetirlo dos veces seguidas. */
  avoid?: string | undefined;
  random?: () => number;
}

export function pickGreeting({ hour, name, showName = true, avoid, random = Math.random }: GreetingInput): string {
  const who = showName ? firstName(name) : null;
  const all = greetingsFor(dayPart(hour)).filter(text => who !== null || !text.includes('{name}')).map(text => who ? t(text).replace('{name}', who) : t(text));
  const fresh = all.filter(text => text !== avoid);
  const pool = fresh.length ? fresh : all;
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[index] ?? 'Hola';
}
