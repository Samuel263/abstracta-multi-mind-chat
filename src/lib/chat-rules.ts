import { z } from 'zod';

export const registrationReady = true;
export const birthdaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Introduce una fecha válida.').refine(value => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= new Date().toISOString().slice(0, 10);
}, 'El cumpleaños debe ser una fecha válida, no futura.');
export function needsBirthday(birthday: string | null) { return !birthday; }
export function demoMessageRows(conversationId: string, ownerId: string, text: string, now = Date.now()) {
  return [
    { conversation_id: conversationId, owner_id: ownerId, role: 'user', content: text, created_at: new Date(now).toISOString() },
    { conversation_id: conversationId, owner_id: ownerId, role: 'assistant', content: demoReply(text), created_at: new Date(now + 1).toISOString() },
  ];
}
export interface Thought { thinking: string; seconds: number }
/** La base aún no tiene las columnas de pensamientos (falta ejecutar supabase/message_thoughts.sql). */
export const missingThoughtColumns = (error: { code?: string } | null) => error?.code === '42703' || error?.code === 'PGRST204';
export function chatMessageRows(conversationId: string, ownerId: string, text: string, reply: string, now = Date.now(), thought?: Thought) {
  return [
    { conversation_id: conversationId, owner_id: ownerId, role: 'user', content: text, created_at: new Date(now).toISOString() },
    { conversation_id: conversationId, owner_id: ownerId, role: 'assistant', content: reply, created_at: new Date(now + 1).toISOString(), ...(thought?.thinking ? { thinking: thought.thinking.slice(0, 30_000), thinking_seconds: thought.seconds || null } : {}) },
  ];
}
export function demoReply(input: string) {
  if (/hola|buenas/i.test(input)) return '¡Hola! Soy Abstract en modo de prueba. Podemos conversar para probar la interfaz; mis respuestas están programadas.';
  if (/gracias/i.test(input)) return '¡De nada! Esta es una respuesta de prueba programada. ¿Qué más quieres probar?';
  return 'He recibido tu mensaje. Esta es una respuesta programada de prueba: no estoy conectado a un modelo de IA real.';
}
export interface ChatSummary { id: string; title: string; unread?: boolean }
export interface ChatMessage { id: string; role: string; content: string; thinking?: string; thinkingSeconds?: number }

/** Los chats se identifican por el uuid de su conversación (la URL es /c/<uuid>). */
const CHAT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isChatId = (value: unknown): value is string => typeof value === 'string' && CHAT_ID.test(value);
