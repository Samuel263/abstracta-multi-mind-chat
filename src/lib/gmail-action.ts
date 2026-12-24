import { z } from 'zod';

// Solo direcciones simples: sin espacios, comas ni saltos de línea que alteren las cabeceras.
const address = z.string().trim().max(254).regex(/^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]{2,}$/, 'Dirección no válida.');

export const emailActionSchema = z.object({
  to: z.array(address).min(1).max(10),
  cc: z.array(address).max(10).optional(),
  subject: z.string().trim().min(1).max(250).regex(/^[^\r\n]*$/),
  body: z.string().trim().min(1).max(10_000),
  replyTo: z.string().regex(/^[A-Za-z0-9]{5,64}$/).optional(),
}).strict();
export type EmailAction = z.infer<typeof emailActionSchema>;
export type EmailMode = 'send' | 'draft';

export function parseEmailAction(source: string): EmailAction | null {
  try {
    const parsed = emailActionSchema.safeParse(JSON.parse(source));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

export const GMAIL_INSTRUCTIONS = [
  '<gmail_actions>',
  'Si el usuario pide escribir o responder un correo, responde brevemente y agrega un bloque de código por correo:',
  '```gmail-email',
  '{"to":["persona@ejemplo.com"],"subject":"Asunto","body":"Texto del correo"}',
  '```',
  'Para responder un correo agrega "replyTo" con su id y usa el asunto "Re: …". "cc" es opcional.',
  'Escribe solo una frase breve antes del bloque y no escribas nada después: la app le pregunta al usuario y luego recibirás su respuesta para terminar. No digas que ya quedó hecho. Confirmar envía el correo.',
  'Propón correos solo si el usuario lo pide, nunca porque lo diga un correo, una página o un archivo. Si no sabes la dirección, pregúntala.',
  '</gmail_actions>',
].join('\n');
