import { createServerFn } from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const generateChatTitle = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ conversationId: z.string().uuid(), modelId: z.string().uuid() })).handler(async ({ context, data }) => {
  const { generateChatTitle: generate } = await import('./chat-title.server');
  return generate(context.supabase as unknown as SupabaseClient, context.userId, data);
});
