import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { sheetActionSchema, spreadsheetIdSchema } from './google-sheets';
import { docActionSchema, docIdSchema } from './google-docs-action';

const app = z.enum(['google-drive', 'google-docs', 'google-sheets']);
const origin = z.string().url().max(200);
const card = z.object({ messageId: z.string().uuid(), action: docActionSchema });

export const loadAppStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ app })).handler(async ({ context, data }) => {
  const { appStatus } = await import('./google-apps.server');
  return appStatus(context.userId, data.app);
});
export const startAppAuth = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ app, origin })).handler(async ({ context, data }) => {
  const { appAuthUrl } = await import('./google-apps.server');
  return { url: await appAuthUrl(context.userId, data.app, data.origin) };
});
export const completeAppAuth = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ app, origin, code: z.string().min(1).max(2000), state: z.string().min(1).max(300) })).handler(async ({ context, data }) => {
  const { finishAppAuth } = await import('./google-apps.server');
  await finishAppAuth(context.userId, data.app, data);
  return { connected: true };
});
export const removeApp = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ app })).handler(async ({ context, data }) => {
  const { disconnectApp } = await import('./google-apps.server');
  await disconnectApp(context.userId, data.app);
  return { connected: false };
});
export const loadDocTitle = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: docIdSchema })).handler(async ({ context, data }) => {
  const { docTitle } = await import('./google-apps.server');
  return docTitle(context.userId, data.id);
});
export const confirmDocAction = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ action: docActionSchema, messageId: z.string().uuid().optional() })).handler(async ({ context, data }) => {
  const { applyDocAction } = await import('./google-apps.server');
  return applyDocAction(context.userId, data.action, data.messageId);
});
export const loadDocCard = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(card).handler(async ({ context, data }) => {
  const { readDocCard } = await import('./google-apps.server');
  return readDocCard(context.userId, data.messageId, data.action);
});
export const cancelDocCard = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(card).handler(async ({ context, data }) => {
  const { cancelDoc } = await import('./google-apps.server');
  await cancelDoc(context.userId, data.messageId, data.action);
  return { status: 'cancelled' as const };
});

const sheetCard = z.object({ messageId: z.string().uuid(), action: sheetActionSchema });
export const loadSheetTitle = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: spreadsheetIdSchema })).handler(async ({ context, data }) => {
  const { sheetTitle } = await import('./google-apps.server');
  return sheetTitle(context.userId, data.id);
});
export const confirmSheetAction = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ action: sheetActionSchema, messageId: z.string().uuid().optional() })).handler(async ({ context, data }) => {
  const { applySheetAction } = await import('./google-apps.server');
  return applySheetAction(context.userId, data.action, data.messageId);
});
export const loadSheetCard = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(sheetCard).handler(async ({ context, data }) => {
  const { readSheetCard } = await import('./google-apps.server');
  return readSheetCard(context.userId, data.messageId, data.action);
});
export const cancelSheetCard = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(sheetCard).handler(async ({ context, data }) => {
  const { cancelSheet } = await import('./google-apps.server');
  await cancelSheet(context.userId, data.messageId, data.action);
  return { status: 'cancelled' as const };
});
