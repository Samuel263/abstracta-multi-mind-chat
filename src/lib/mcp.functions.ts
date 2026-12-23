import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { mcpCallSchema, newServerSchema } from './mcp';

const id = z.string().uuid();
const card = z.object({ messageId: id, call: mcpCallSchema });

export const loadMcpServers = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { mcpServers } = await import('./mcp.server');
  return mcpServers(context.userId);
});
export const createMcpServer = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(newServerSchema).handler(async ({ context, data }) => {
  const { addMcpServer } = await import('./mcp.server');
  await addMcpServer(context.userId, data);
  return { ok: true };
});
export const toggleMcpServer = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id, enabled: z.boolean() })).handler(async ({ context, data }) => {
  const { setMcpServer } = await import('./mcp.server');
  await setMcpServer(context.userId, data.id, data.enabled);
  return { ok: true };
});
export const deleteMcpServer = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id })).handler(async ({ context, data }) => {
  const { removeMcpServer } = await import('./mcp.server');
  await removeMcpServer(context.userId, data.id);
  return { ok: true };
});
export const confirmMcpCall = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ call: mcpCallSchema, messageId: id.optional() })).handler(async ({ context, data }) => {
  const { runMcpCall } = await import('./mcp.server');
  return runMcpCall(context.userId, data.call, data.messageId);
});
export const loadMcpCard = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(card).handler(async ({ context, data }) => {
  const { readMcpCard } = await import('./mcp.server');
  return readMcpCard(context.userId, data.messageId, data.call);
});
export const cancelMcpCard = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(card).handler(async ({ context, data }) => {
  const { cancelMcpCall } = await import('./mcp.server');
  await cancelMcpCall(context.userId, data.messageId, data.call);
  return { status: 'cancelled' as const };
});
