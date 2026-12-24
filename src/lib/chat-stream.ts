import { z } from 'zod';
import { DATASET_IDS } from './datasets';
import { parseContent } from './attachments';

export const chatStreamInputSchema = z.object({
  conversationId: z.string().uuid().nullable(),
  // Texto del usuario más las marcas de sus imágenes.
  text: z.string().trim().min(1).max(3_100_000).refine(value => parseContent(value).text.length <= 4000, 'El mensaje es demasiado largo.'),
  modelId: z.string().uuid(),
  failover: z.boolean().optional(),
  skipFallback: z.array(z.string().uuid()).max(200).optional(),
  // Modo incógnito: no se guarda nada y el historial lo manda el navegador.
  temporary: z.boolean().optional(),
  web: z.boolean().optional(),
  reasoning: z.boolean().optional(),
  calendar: z.boolean().optional(),
  gmail: z.boolean().optional(),
  drive: z.boolean().optional(),
  docs: z.boolean().optional(),
  sheets: z.boolean().optional(),
  slides: z.boolean().optional(),
  grokipedia: z.boolean().optional(),
  wikipedia: z.boolean().optional(),
  datasets: z.array(z.enum(DATASET_IDS)).max(DATASET_IDS.length).optional(),
  timeZone: z.string().max(60).optional(),
  // El usuario respondió un permiso: el modelo termina ese mismo mensaje.
  resume: z.object({ messageId: z.string().uuid().nullable(), fallback: z.string().min(1).max(2000), links: z.array(z.string().url().max(500)).max(10) }).optional(),
  // false: el modelo no lee imágenes y las del historial no se le envían.
  vision: z.boolean().optional(),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(3_100_000) })).max(40).optional(),
});

const streamEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({ type: z.literal('reset') }),
  z.object({ type: z.literal('thinking'), text: z.string() }),
  z.object({ type: z.literal('search'), query: z.string().max(200).nullable() }),
  z.object({ type: z.literal('switch'), from: z.string().max(60), to: z.string().max(60), reason: z.string().max(100) }),
  z.object({ type: z.literal('done'), conversationId: z.string().uuid() }),
  z.object({ type: z.literal('error'), message: z.string().min(1).max(500) }),
]);

/** Lee NDJSON para no depender de la reconexión automática de EventSource en un POST autenticado. */
export interface FailoverHandlers { onReset?: () => void; onThinking?: (text: string) => void; onSearch?: (query: string | null) => void; onSwitch?: (info: { from: string; to: string; reason: string }) => void }

export async function readChatStream(response: Response, onDelta: (text: string) => void, handlers: FailoverHandlers = {}): Promise<string> {
  if (!response.body) throw new Error('No se pudo abrir la respuesta en streaming.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let conversationId: string | null = null;

  function consume(line: string) {
    if (!line.trim()) return;
    let event: z.infer<typeof streamEventSchema>;
    try { event = streamEventSchema.parse(JSON.parse(line)); }
    catch { throw new Error('No se pudo interpretar la respuesta en streaming.'); }
    if (event.type === 'delta') onDelta(event.text);
    else if (event.type === 'reset') handlers.onReset?.();
    else if (event.type === 'thinking') handlers.onThinking?.(event.text);
    else if (event.type === 'search') handlers.onSearch?.(event.query);
    else if (event.type === 'switch') handlers.onSwitch?.({ from: event.from, to: event.to, reason: event.reason });
    else if (event.type === 'done') conversationId = event.conversationId;
    else throw new Error(event.message);
  }

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) consume(line.replace(/\r$/, ''));
    if (done) break;
  }
  if (buffer.trim()) consume(buffer.replace(/\r$/, ''));
  if (!conversationId) throw new Error('La respuesta terminó antes de confirmar el mensaje.');
  return conversationId;
}

export async function streamModelMessage(input: z.infer<typeof chatStreamInputSchema> & {
  accessToken: string;
  signal?: AbortSignal;
  onDelta: (text: string) => void;
} & FailoverHandlers): Promise<{ conversationId: string }> {
  const response = await fetch('/api/chat/stream', {
    method: 'POST',
    ...(input.signal ? { signal: input.signal } : {}),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${input.accessToken}` },
    body: JSON.stringify({ conversationId: input.conversationId, text: input.text, modelId: input.modelId, ...(input.failover === undefined ? {} : { failover: input.failover }), ...(input.skipFallback?.length ? { skipFallback: input.skipFallback } : {}), ...(input.vision === false ? { vision: false } : {}), ...(input.web ? { web: true } : {}), ...(input.reasoning ? { reasoning: true } : {}), ...(input.calendar ? { calendar: true, timeZone: input.timeZone } : {}), ...(input.gmail ? { gmail: true } : {}), ...(input.drive ? { drive: true } : {}), ...(input.docs ? { docs: true } : {}), ...(input.sheets ? { sheets: true } : {}), ...(input.slides ? { slides: true } : {}), ...(input.grokipedia ? { grokipedia: true } : {}), ...(input.wikipedia ? { wikipedia: true } : {}), ...(input.datasets?.length ? { datasets: input.datasets } : {}), ...(input.resume ? { resume: input.resume } : {}), ...(input.temporary ? { temporary: true, history: input.history ?? [] } : {}) }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => undefined) as { error?: unknown } | undefined;
    throw new Error(typeof body?.error === 'string' ? body.error : 'No se pudo iniciar la respuesta. Inténtalo nuevamente.');
  }
  return { conversationId: await readChatStream(response, input.onDelta, { ...(input.onReset ? { onReset: input.onReset } : {}), ...(input.onThinking ? { onThinking: input.onThinking } : {}), ...(input.onSearch ? { onSearch: input.onSearch } : {}), ...(input.onSwitch ? { onSwitch: input.onSwitch } : {}) }) };
}
