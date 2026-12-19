import { createServerFn } from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { chatMessageRows } from './chat-rules';
import { ProviderError, completeChat, detectProvider, type ChatTurn } from './model-gateway';
import { apiKeySchema, providerLabel } from './model-providers';

// Saved credentials are resolved server-side for the authenticated owner.
function database(client: unknown) { return client as SupabaseClient; }
const HISTORY_LIMIT = 40;

export const detectModelProvider = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ apiKey: apiKeySchema })).handler(async ({ data }) => {
  try {
    const found = await detectProvider(data.apiKey);
    return { provider: found.provider, providerLabel: providerLabel(found.provider), models: found.models };
  } catch (error) {
    throw new Error(error instanceof ProviderError ? error.message : 'No se pudo detectar el proveedor. Inténtalo nuevamente.');
  }
});

export const sendModelMessage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({
  conversationId: z.string().uuid().nullable(),
  text: z.string().trim().min(1).max(4000),
  modelId: z.string().uuid(),
})).handler(async ({ context, data }) => {
  const db = database(context.supabase);
  const { resolveSavedModel } = await import('./saved-models.server');
  const model = await resolveSavedModel(context.userId, data.modelId);
  let history: ChatTurn[] = [];
  if (data.conversationId) {
    const chat = await db.from('conversations').select('id').eq('id', data.conversationId).eq('owner_id', context.userId).single();
    if (chat.error) throw new Error('No tienes acceso a este chat.');
    const past = await db.from('messages').select('role,content').eq('owner_id', context.userId).eq('conversation_id', data.conversationId).order('created_at', { ascending: false }).limit(HISTORY_LIMIT);
    if (past.error) throw new Error('No se pudo cargar el historial del chat.');
    history = (past.data as { role: string; content: string }[]).reverse().flatMap(row => row.role === 'user' || row.role === 'assistant' ? [{ role: row.role, content: row.content } as ChatTurn] : []);
  }
  // Primero el modelo: si falla no guardamos nada y el usuario puede reintentar sin duplicar mensajes.
  let reply: string;
  try { reply = await completeChat({ ...model, messages: [...history, { role: 'user', content: data.text }] }); }
  catch (error) { throw new Error(error instanceof ProviderError ? error.message : 'No se pudo obtener respuesta del modelo. Inténtalo nuevamente.'); }
  if (!reply) throw new Error('El modelo no devolvió texto. Prueba de nuevo o elige otro modelo.');
  let id = data.conversationId;
  if (!id) {
    const chat = await db.from('conversations').insert({ owner_id: context.userId, title: data.text.slice(0, 60) }).select('id').single();
    if (chat.error) throw new Error('No se pudo crear el chat.');
    id = String(chat.data['id']);
  }
  const saved = await db.from('messages').insert(chatMessageRows(id, context.userId, data.text, reply));
  if (saved.error) throw new Error('No se pudo guardar la conversación. Puedes volver a intentarlo.');
  return { conversationId: id };
});
