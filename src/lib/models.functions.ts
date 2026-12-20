import { createServerFn } from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { ProviderError, completeChat, detectProvider } from './model-gateway';
import { apiKeySchema, providerLabel } from './model-providers';

// Saved credentials are resolved server-side for the authenticated owner.
function database(client: unknown) { return client as SupabaseClient; }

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
  const { prepareModelChat, saveModelChat } = await import('./model-chat.server');
  const prepared = await prepareModelChat(db, context.userId, data);
  // Primero el modelo: si falla no guardamos nada y el usuario puede reintentar sin duplicar mensajes.
  let reply: string;
  try { reply = await completeChat({ ...(await prepared.primary.load()), messages: prepared.messages }); }
  catch (error) { throw new Error(error instanceof ProviderError ? error.message : 'No se pudo obtener respuesta del modelo. Inténtalo nuevamente.'); }
  if (!reply) throw new Error('El modelo no devolvió texto. Prueba de nuevo o elige otro modelo.');
  const id = await saveModelChat(db, context.userId, data.conversationId, data.text, reply);
  return { conversationId: id };
});
