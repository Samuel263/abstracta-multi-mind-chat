import { createServerFn } from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const database = (client: unknown) => client as SupabaseClient;

export const loadChatSuggestions = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  const { readChatSuggestions } = await import('./chat-suggestions.server');
  return readChatSuggestions(database(context.supabase), context.userId, data.id);
});

export const generateChatSuggestions = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ conversationId: z.string().uuid(), modelId: z.string().uuid() })).handler(async ({ context, data }) => {
  const { generateChatSuggestions: generate } = await import('./chat-suggestions.server');
  return generate(database(context.supabase), context.userId, data);
});
