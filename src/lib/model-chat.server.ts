import type { SupabaseClient } from '@supabase/supabase-js';
import { chatMessageRows, missingThoughtColumns, type Thought } from './chat-rules';
import { composeContent, limitImages, parseContent, plainText } from './attachments';
import type { ChatTurn } from './model-gateway';

const HISTORY_LIMIT = 40;

export async function prepareModelChat(db: SupabaseClient, ownerId: string, input: { conversationId: string | null; text: string; modelId: string; temporary?: boolean | undefined; history?: ChatTurn[] | undefined; vision?: boolean | undefined }) {
  const { listModelCandidates } = await import('./saved-models.server');
  const { primary, fallbacks } = await listModelCandidates(ownerId, input.modelId);
  let history: ChatTurn[] = input.temporary ? input.history ?? [] : [];
  if (input.conversationId && !input.temporary) {
    const chat = await db.from('conversations').select('id').eq('id', input.conversationId).eq('owner_id', ownerId).single();
    if (chat.error) throw new Error('No tienes acceso a este chat.');
    const past = await db.from('messages').select('role,content').eq('owner_id', ownerId).eq('conversation_id', input.conversationId).order('created_at', { ascending: false }).limit(HISTORY_LIMIT);
    if (past.error) throw new Error('No se pudo cargar el historial del chat.');
    history = (past.data as { role: string; content: string }[]).reverse().flatMap(row => row.role === 'user' || row.role === 'assistant' ? [{ role: row.role, content: row.content } as ChatTurn] : []);
  }
  const turns = limitImages([...history, { role: 'user', content: input.text } as ChatTurn], input.vision === false ? 0 : 8, 12_000_000);
  return { primary, fallbacks, messages: await Promise.all(turns.map(turn => inlineImages(db, turn))) };
}

/** Los proveedores reciben la imagen en base64: se descargan las guardadas (RLS limita a las propias). */
async function inlineImages(db: SupabaseClient, turn: ChatTurn): Promise<ChatTurn> {
  const { text, images } = parseContent(turn.content);
  if (turn.role !== 'user' || images.every(ref => ref.startsWith('data:'))) return turn;
  const inline = await Promise.all(images.map(async ref => {
    if (ref.startsWith('data:')) return ref;
    const file = await db.storage.from('attachments').download(ref);
    if (file.error) throw new Error('No se pudo cargar una imagen adjunta.');
    return `data:image/jpeg;base64,${Buffer.from(await file.data.arrayBuffer()).toString('base64')}`;
  }));
  return { ...turn, content: composeContent(text, inline) };
}

/** Añade el cierre a la respuesta que esperaba la decisión del usuario. */
export async function appendToReply(db: SupabaseClient, ownerId: string, conversationId: string, messageId: string, addition: string) {
  const found = await db.from('messages').select('content').eq('id', messageId).eq('owner_id', ownerId).eq('conversation_id', conversationId).eq('role', 'assistant').single();
  if (found.error) throw new Error('No se encontró el mensaje que esperaba tu respuesta.');
  const saved = await db.from('messages').update({ content: `${String(found.data['content']).trimEnd()}\n\n${addition}` }).eq('id', messageId).eq('owner_id', ownerId);
  if (saved.error) throw new Error('No se pudo guardar el final de la respuesta.');
}

export async function saveModelChat(db: SupabaseClient, ownerId: string, conversationId: string | null, text: string, reply: string, thought?: Thought) {
  let id = conversationId;
  if (!id) {
    const chat = await db.from('conversations').insert({ owner_id: ownerId, title: plainText(text).slice(0, 60) }).select('id').single();
    if (chat.error) throw new Error('No se pudo crear el chat.');
    id = String(chat.data['id']);
  }
  let saved = await db.from('messages').insert(chatMessageRows(id, ownerId, text, reply, Date.now(), thought));
  if (missingThoughtColumns(saved.error)) saved = await db.from('messages').insert(chatMessageRows(id, ownerId, text, reply));
  if (saved.error) throw new Error('No se pudo guardar la conversación. Puedes volver a intentarlo.');
  return id;
}
