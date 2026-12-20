import type { SupabaseClient } from '@supabase/supabase-js';
import { completeChat } from './model-gateway';
import { normalizeSuggestions, parseSuggestions, suggestionsPrompt, type ChatSuggestion, type SuggestionsResult } from './chat-suggestions';

// `chat_suggestions` se crea con supabase/chat_suggestions.sql; los tipos generados no la incluyen, por eso el cliente es genérico.
/** PostgREST / Postgres: la tabla todavía no existe (SQL sin ejecutar). */
const missing = (code?: string) => code === 'PGRST205' || code === '42P01';

export async function readChatSuggestions(db: SupabaseClient, owner: string, conversationId: string): Promise<SuggestionsResult> {
  const result = await db.from('chat_suggestions').select('suggestions').eq('conversation_id', conversationId).eq('owner_id', owner).maybeSingle();
  if (result.error) {
    if (missing(result.error.code)) return { available: false, suggestions: [] };
    throw new Error('No se pudieron cargar las sugerencias.');
  }
  return { available: true, suggestions: normalizeSuggestions(result.data?.['suggestions']) };
}

/**
 * Pide a la IA (el mismo modelo del chat) los siguientes pasos según el final de la conversación y los guarda,
 * reemplazando los anteriores. Nunca lanza por fallos del modelo: sin sugerencias el chat sigue igual.
 */
export async function generateChatSuggestions(db: SupabaseClient, owner: string, input: { conversationId: string; modelId: string }): Promise<SuggestionsResult> {
  // Comprueba primero que la tabla existe para no gastar una llamada al modelo en vano.
  const probe = await db.from('chat_suggestions').select('conversation_id').eq('conversation_id', input.conversationId).eq('owner_id', owner).maybeSingle();
  if (probe.error) {
    if (missing(probe.error.code)) return { available: false, suggestions: [] };
    return { available: true, suggestions: [] };
  }
  const past = await db.from('messages').select('role,content').eq('owner_id', owner).eq('conversation_id', input.conversationId).order('created_at', { ascending: false }).limit(6);
  if (past.error || !past.data?.length) return { available: true, suggestions: [] };
  const turns = (past.data as Array<{ role: string; content: string }>).reverse();

  let suggestions: ChatSuggestion[] = [];
  try {
    const { listModelCandidates } = await import('./saved-models.server');
    const { primary } = await listModelCandidates(owner, input.modelId);
    const credentials = await primary.load();
    const reply = await completeChat({ ...credentials, messages: [{ role: 'user', content: suggestionsPrompt(turns) }] });
    suggestions = parseSuggestions(reply);
  } catch { return { available: true, suggestions: [] }; }
  if (!suggestions.length) return { available: true, suggestions: [] };

  const saved = await db.from('chat_suggestions').upsert({ conversation_id: input.conversationId, owner_id: owner, suggestions, updated_at: new Date().toISOString() }, { onConflict: 'conversation_id' });
  if (saved.error) return { available: !missing(saved.error.code), suggestions: [] };
  return { available: true, suggestions };
}
