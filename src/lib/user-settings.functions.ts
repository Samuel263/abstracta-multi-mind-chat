import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { settingsSchema } from './settings';

export const loadUserSettings = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { readUserSettings } = await import('./user-settings.server');
  return readUserSettings(context.userId);
});
export const saveUserSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(settingsSchema).handler(async ({ context, data }) => {
  const { writeUserSettings } = await import('./user-settings.server');
  return writeUserSettings(context.userId, data);
});
