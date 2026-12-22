import { plainText } from './attachments';
const SNIPPET = 1200;
export const MAX_TITLE = 50;

/** Instrucción que se le manda a la IA con el primer intercambio del chat. */
export function titlePrompt(turns: Array<{ role: string; content: string }>): string {
  const transcript = turns
    .slice(0, 2)
    .map((turn) => `${turn.role === 'user' ? 'Usuario' : 'Asistente'}: ${plainText(turn.content).trim().slice(0, SNIPPET)}`)
    .join('\n\n');
  return [
    'Ponle nombre a este chat. Escribe un título muy corto (2 a 5 palabras, máximo 40 caracteres) que resuma de qué trata, en el mismo idioma de la conversación.',
    'Responde SOLO con el título: sin comillas, sin punto final, sin explicaciones.',
    '',
    'Conversación:',
    transcript,
  ].join('\n');
}

/** Limpia lo que devuelve el modelo hasta dejar solo el título; null si no sirve. */
export function cleanTitle(raw: string): string | null {
  const line = raw.split(/\r?\n/).map((part) => part.trim()).find(Boolean) ?? '';
  const title = line
    .replace(/^(t[ií]tulo|title|nombre)\s*:\s*/i, '')
    .replace(/^[#>*\-\s]+/, '')
    .replace(/^["'“”‘’«»`*_]+|["'“”‘’«»`*_]+$/g, '')
    .replace(/[.。]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TITLE)
    .trim();
  return title || null;
}
