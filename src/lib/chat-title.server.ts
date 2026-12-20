import type { SupabaseClient } from '@supabase/supabase-js';
import { completeChat } from './model-gateway';
import { cleanTitle, titlePrompt } from './chat-title';

/**
 * Pide a la IA (el mismo modelo del chat) un nombre corto para el chat y lo guarda en `conversations.title`.
 * Solo actúa en el primer intercambio (un mensaje y su respuesta); el nombre queda guardado y no se vuelve a generar.
 * Nunca lanza por fallos del modelo: si algo falla, el chat conserva el nombre provisional.
 */
export async function generateChatTitle(db: SupabaseClient, owner: string, input: { conversationId: string; modelId: string }): Promise<{ title: string | null }> {
  const past = await db.from('messages').select('role,content').eq('owner_id', owner).eq('conversation_id', input.conversationId).order('created_at', { ascending: true }).limit(3);
  const turns = (past.data ?? []) as Array<{ role: string; content: string }>;
  if (past.error || !turns.length || turns.length > 2) return { title: null };

  let title: string | null = null;
  try {
    const { listModelCandidates } = await import('./saved-models.server');
    const { primary } = await listModelCandidates(owner, input.modelId);
    const credentials = await primary.load();
    title = cleanTitle(await completeChat({ ...credentials, messages: [{ role: 'user', content: titlePrompt(turns) }] }));
  } catch { return { title: null }; }
  if (!title) return { title: null };

  const saved = await db.from('conversations').update({ title }).eq('id', input.conversationId).eq('owner_id', owner).select('id').maybeSingle();
  return saved.error || !saved.data ? { title: null } : { title };
}
