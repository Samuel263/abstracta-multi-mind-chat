import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { calendarActionSchema, eventIdSchema } from './calendar-action';

const origin = z.string().url().max(200);

export const loadCalendarStatus = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { calendarStatus } = await import('./google-calendar.server');
  return calendarStatus(context.userId);
});
export const startCalendarAuth = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ origin })).handler(async ({ context, data }) => {
  const { calendarAuthUrl } = await import('./google-calendar.server');
  return { url: await calendarAuthUrl(context.userId, data.origin) };
});
export const completeCalendarAuth = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ origin, code: z.string().min(1).max(2000), state: z.string().min(1).max(300) })).handler(async ({ context, data }) => {
  const { finishCalendarAuth } = await import('./google-calendar.server');
  await finishCalendarAuth(context.userId, data);
  return { connected: true };
});
export const removeCalendar = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { disconnectCalendar } = await import('./google-calendar.server');
  await disconnectCalendar(context.userId);
  return { connected: false };
});
export const loadCalendarEvent = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: eventIdSchema })).handler(async ({ context, data }) => {
  const { readEvent } = await import('./google-calendar.server');
  return readEvent(context.userId, data.id);
});
export const confirmCalendarAction = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ action: calendarActionSchema, timeZone: z.string().min(1).max(60) })).handler(async ({ context, data }) => {
  const { applyCalendarAction } = await import('./google-calendar.server');
  return applyCalendarAction(context.userId, data.action, data.timeZone);
});
