import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { emailActionSchema } from './gmail-action';

const origin = z.string().url().max(200);
const card = z.object({ messageId: z.string().uuid(), action: emailActionSchema });

export const loadGmailStatus = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { gmailStatus } = await import('./gmail.server');
  return gmailStatus(context.userId);
});
export const startGmailAuth = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ origin })).handler(async ({ context, data }) => {
  const { gmailAuthUrl } = await import('./gmail.server');
  return { url: await gmailAuthUrl(context.userId, data.origin) };
});
export const completeGmailAuth = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ origin, code: z.string().min(1).max(2000), state: z.string().min(1).max(300) })).handler(async ({ context, data }) => {
  const { finishGmailAuth } = await import('./gmail.server');
  await finishGmailAuth(context.userId, data);
  return { connected: true };
});
export const removeGmail = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { disconnectGmail } = await import('./gmail.server');
  await disconnectGmail(context.userId);
  return { connected: false };
});
export const confirmEmailAction = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ action: emailActionSchema, mode: z.enum(['send', 'draft']), messageId: z.string().uuid().optional() })).handler(async ({ context, data }) => {
  const { applyEmailAction } = await import('./gmail.server');
  return applyEmailAction(context.userId, data.action, data.mode, data.messageId);
});
export const loadEmailCard = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(card).handler(async ({ context, data }) => {
  const { readEmailCard } = await import('./gmail.server');
  return readEmailCard(context.userId, data.messageId, data.action);
});
export const cancelEmailCard = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(card).handler(async ({ context, data }) => {
  const { cancelEmail } = await import('./gmail.server');
  await cancelEmail(context.userId, data.messageId, data.action);
  return { status: 'cancelled' as const };
});
