import { createServerFn } from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const input = z.object({
  conversationId: z.string().uuid().nullable(),
  text: z.string().trim().min(1).max(3_100_000),
  reply: z.string().trim().min(1).max(200_000),
  thinking: z.string().max(200_000).optional(),
  seconds: z.number().int().nonnegative().optional(),
});

export const saveStopped = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(input).handler(async ({ context, data }) => {
  const { saveStoppedReply } = await import('./stopped-reply.server');
  return saveStoppedReply(context.supabase as unknown as SupabaseClient, context.userId, data);
});
