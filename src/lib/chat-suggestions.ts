import { plainText } from './attachments';
import { z } from 'zod';

/** Sugerencia de siguiente paso: `title` es lo que se ve en el chip y `prompt` lo que se envía a la IA al hacer clic. */
export const chatSuggestionSchema = z.object({
  title: z.string().trim().min(1).max(60),
  prompt: z.string().trim().min(1).max(1000),
});
export type ChatSuggestion = z.infer<typeof chatSuggestionSchema>;

/** `available` es false mientras no se haya ejecutado supabase/chat_suggestions.sql. */
export interface SuggestionsResult { available: boolean; suggestions: ChatSuggestion[] }

export const MAX_SUGGESTIONS = 4;
const SNIPPET = 1200;
const TURNS = 6;

/** Convierte lo guardado o lo que devuelve el modelo en sugerencias válidas, sin repetidos y con tope. */
export function normalizeSuggestions(raw: unknown): ChatSuggestion[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ChatSuggestion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const title = typeof record['title'] === 'string' ? record['title'].replace(/\s+/g, ' ').trim().slice(0, 60).trim() : '';
    const prompt = typeof record['prompt'] === 'string' ? record['prompt'].trim().slice(0, 1000).trim() : '';
    const key = title.toLowerCase();
    if (!title || !prompt || seen.has(key)) continue;
    seen.add(key);
    out.push({ title, prompt });
    if (out.length === MAX_SUGGESTIONS) break;
  }
  return out;
}

/** Extrae las sugerencias de la respuesta del modelo, tolerando bloques ```json y texto alrededor. */
export function parseSuggestions(text: string): ChatSuggestion[] {
  const clean = text.replace(/```(?:json)?/gi, '').trim();
  const candidates: string[] = [];
  const object = clean.slice(clean.indexOf('{'), clean.lastIndexOf('}') + 1);
  const array = clean.slice(clean.indexOf('['), clean.lastIndexOf(']') + 1);
  if (object.startsWith('{')) candidates.push(object);
  if (array.startsWith('[')) candidates.push(array);
  for (const candidate of candidates) {
    try {
      const value: unknown = JSON.parse(candidate);
      const list = Array.isArray(value) ? value : value && typeof value === 'object' ? (value as Record<string, unknown>)['suggestions'] : undefined;
      const found = normalizeSuggestions(list);
      if (found.length) return found;
    } catch { /* prueba el siguiente formato */ }
  }
  return [];
}

/** Instrucción que se le manda a la IA con el final de la conversación. */
export function suggestionsPrompt(turns: Array<{ role: string; content: string }>): string {
  const transcript = turns.slice(-TURNS)
    .map(turn => `${turn.role === 'user' ? 'Usuario' : 'Asistente'}: ${plainText(turn.content).trim().slice(0, SNIPPET)}`)
    .join('\n\n');
  return [
    'Eres el generador de sugerencias de un chat. Lee el final de la conversación y propón 3 siguientes pasos que el usuario podría pedir a continuación.',
    'Cada sugerencia tiene:',
    '- "title": título corto de 2 a 5 palabras (máximo 40 caracteres), por ejemplo "Agregar modo oscuro".',
    '- "prompt": instrucción detallada y autosuficiente (1 a 3 frases, máximo 400 caracteres), escrita en primera persona como si el usuario se la enviara al asistente.',
    'Usa el mismo idioma de la conversación. No repitas lo que ya se hizo. Responde SOLO con JSON válido, sin texto extra ni bloques de código, con esta forma:',
    '{"suggestions":[{"title":"...","prompt":"..."}]}',
    '',
    'Conversación:',
    transcript,
  ].join('\n');
}
