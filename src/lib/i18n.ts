import { useSyncExternalStore } from 'react';
import { ROWS } from './i18n-dictionary';

export const LANGUAGES = [
  { id: 'es', name: 'Español (Latinoamérica)', english: 'Spanish (Latin America)' },
  { id: 'en', name: 'English (United States)', english: 'English (United States)' },
  { id: 'pt', name: 'Português (Brasil)', english: 'Portuguese (Brazil)' },
  { id: 'fr', name: 'Français (France)', english: 'French (France)' },
  { id: 'it', name: 'Italiano (Italia)', english: 'Italian (Italy)' },
  { id: 'de', name: 'Deutsch (Deutschland)', english: 'German (Germany)' },
] as const;
export type Lang = (typeof LANGUAGES)[number]['id'];

const KEY = 'abstract.lang';
const dictionary = new Map(ROWS.trim().split('\n').map(row => { const cells = row.split('|'); return [cells[0]!, cells] as const; }));
const known = (value: string | null | undefined): value is Lang => LANGUAGES.some(item => item.id === value);

/** Idioma del navegador; si no está entre los disponibles, inglés. */
export function detectLang(preferred: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages): Lang {
  for (const tag of preferred) { const base = tag.slice(0, 2).toLowerCase(); if (known(base)) return base; }
  return 'en';
}
function read(): Lang {
  try { const saved = localStorage.getItem(KEY); if (known(saved)) return saved; } catch { /* Sin almacenamiento. */ }
  return detectLang();
}

let active: Lang = 'es';
let chosen: Lang | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Traduce un texto escrito en español. Si no está en el diccionario, lo devuelve igual. */
export function t(text: string): string {
  const index = LANGUAGES.findIndex(item => item.id === active);
  return dictionary.get(text)?.[index] ?? text;
}
export function applyLang(lang: Lang) { active = lang; if (typeof document !== 'undefined') document.documentElement.lang = lang; }
export function setLang(lang: Lang) {
  chosen = lang;
  try { localStorage.setItem(KEY, lang); } catch { /* Solo dura esta sesión. */ }
  listeners.forEach(listener => listener());
}
/** Idioma vigente. En el servidor y durante la hidratación es español, para que el HTML coincida. */
export function useLang(): Lang { return useSyncExternalStore(subscribe, () => (chosen ??= read()), () => 'es'); }
