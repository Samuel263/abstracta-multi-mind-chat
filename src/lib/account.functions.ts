import { createServerFn } from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { birthdaySchema, demoMessageRows, missingThoughtColumns, type ChatMessage, type ChatSummary } from './chat-rules';
import { z } from 'zod';

// App-owned contracts remain separate from the platform-generated Cloud types.
function database(client: unknown) { return client as SupabaseClient; }
export const loadAccount = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = database(context.supabase);
  const [profile, workspace] = await Promise.all([
    db.from('profiles').select('display_name,birthday').eq('id', context.userId).single(),
    db.from('workspaces').select('id,name').eq('owner_id', context.userId).single(),
  ]);
  if (profile.error || workspace.error) throw new Error('No se pudo cargar tu espacio personal. Inténtalo nuevamente.');
  return { userId: context.userId, profile: profile.data as { display_name: string; birthday: string | null }, workspace: workspace.data as { id: string; name: string } };
});
export const saveBirthday = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(birthdaySchema).handler(async ({ context, data }) => {
  const result = await database(context.supabase).from('profiles').update({ birthday: data }).eq('id', context.userId).select('id').single();
  if (result.error) throw new Error('No se pudo guardar tu cumpleaños. Inténtalo nuevamente.');
  return { saved: true };
});
export const loadChats = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ offset: z.number().int().nonnegative() })).handler(async ({ context, data }) => {
  const query = (columns: string) => database(context.supabase).from('conversations').select(columns).eq('owner_id', context.userId).order('created_at', { ascending: false }).order('id').range(data.offset, data.offset + 29);
  let result = await query('id,title,unread');
  // Sin supabase/unread_messages.sql no existe la columna: los chats se cargan igual.
  if (missingThoughtColumns(result.error)) result = await query('id,title');
  if (result.error) throw new Error('No se pudieron cargar tus chats.');
  return result.data as unknown as ChatSummary[];
});
export const markChatRead = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  const result = await database(context.supabase).from('conversations').update({ unread: false }).eq('id', data.id).eq('owner_id', context.userId);
  if (result.error && !missingThoughtColumns(result.error)) throw new Error('No se pudo marcar el chat como leído.');
  return { read: true };
});
export const loadChat = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  // Solo devuelve el chat si es del usuario; si no existe o es de otra persona, null (sin distinguir cuál).
  const result = await database(context.supabase).from('conversations').select('id,title').eq('id', data.id).eq('owner_id', context.userId).maybeSingle();
  if (result.error) throw new Error('No se pudo abrir el chat.');
  return (result.data ?? null) as ChatSummary | null;
});
export const loadMessages = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid(), offset: z.number().int().nonnegative() })).handler(async ({ context, data }) => {
  const query = (columns: string) => database(context.supabase).from('messages').select(columns).eq('owner_id', context.userId).eq('conversation_id', data.id).order('created_at').order('id').range(data.offset, data.offset + 99);
  let result = await query('id,role,content,thinking,thinking_seconds');
  if (missingThoughtColumns(result.error)) result = await query('id,role,content');
  if (result.error) throw new Error('No se pudieron cargar los mensajes.');
  return (result.data as unknown as (Omit<ChatMessage, 'thinking' | 'thinkingSeconds'> & { thinking?: string | null; thinking_seconds?: number | null })[])
    .map(({ thinking, thinking_seconds, ...row }): ChatMessage => ({ ...row, ...(thinking ? { thinking } : {}), ...(thinking_seconds ? { thinkingSeconds: thinking_seconds } : {}) }));
});
export const sendDemoMessage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ conversationId: z.string().uuid().nullable(), text: z.string().trim().min(1).max(4000) })).handler(async ({ context, data }) => {
  const db = database(context.supabase);
  let id = data.conversationId;
  if (!id) {
    const chat = await db.from('conversations').insert({ owner_id: context.userId, title: data.text.slice(0, 60) }).select('id').single();
    if (chat.error) throw new Error('No se pudo crear el chat.');
    id = String(chat.data['id']);
  } else {
    const chat = await db.from('conversations').select('id').eq('id', id).eq('owner_id', context.userId).single();
    if (chat.error) throw new Error('No tienes acceso a este chat.');
  }
  const result = await db.from('messages').insert(demoMessageRows(id, context.userId, data.text));
  if (result.error) throw new Error('No se pudo guardar el mensaje. Puedes volver a intentarlo.');
  return { conversationId: id };
});
