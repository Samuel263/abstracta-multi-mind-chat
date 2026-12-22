import type { SupabaseClient } from '@supabase/supabase-js';
import { saveModelChat } from './model-chat.server';
import { plainText } from './attachments';

type Row = { role: string; content: string };
export interface StoppedReply { conversationId: string | null; text: string; reply: string; thinking?: string | undefined; seconds?: number | undefined }

/** `rows` va del más nuevo al más viejo. Cierto si el servidor alcanzó a guardar la respuesta completa. */
export function alreadySaved([assistant, user]: Row[], text: string, partial: string) {
  return assistant?.role === 'assistant' && user?.role === 'user' && user.content === text && assistant.content.startsWith(partial);
}

/** Guarda lo que la IA alcanzó a escribir antes de que el usuario la detuviera, sin duplicar. */
export async function saveStoppedReply(db: SupabaseClient, owner: string, input: StoppedReply) {
  // En un chat nuevo no se conoce el id: se busca entre los creados hace muy poco con el mismo título provisional.
  let candidates = input.conversationId ? [input.conversationId] : [];
  if (input.conversationId) {
    const chat = await db.from('conversations').select('id').eq('id', input.conversationId).eq('owner_id', owner).single();
    if (chat.error) throw new Error('No tienes acceso a este chat.');
  } else {
    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    const recent = await db.from('conversations').select('id').eq('owner_id', owner).eq('title', plainText(input.text).slice(0, 60)).gte('created_at', since);
    candidates = ((recent.data ?? []) as { id: string }[]).map(row => row.id);
  }
  for (const id of candidates) {
    const last = await db.from('messages').select('role,content').eq('owner_id', owner).eq('conversation_id', id).order('created_at', { ascending: false }).limit(2);
    if (!last.error && alreadySaved(last.data as Row[], input.text, input.reply)) return { conversationId: id };
  }
  return { conversationId: await saveModelChat(db, owner, input.conversationId, input.text, input.reply, { thinking: input.thinking ?? '', seconds: input.seconds ?? 0 }) };
}
