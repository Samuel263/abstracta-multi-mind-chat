import { ProviderError, streamChatWithFallback, type ChatTurn } from './model-gateway';
import type { ProviderId } from './model-providers';

/** Un modelo guardado del usuario. Las credenciales se descifran solo cuando se va a usar. */
export interface ModelCandidate {
  id: string;
  name: string;
  provider: ProviderId;
  load: () => Promise<{ provider: ProviderId; modelId: string; apiKey: string }>;
}

export interface FailoverEvents {
  onDelta: (text: string) => void;
  /** Se llama si el modelo que falló ya había emitido texto: el cliente debe descartarlo. */
  onReset: () => void;
  onThinking?: (text: string) => void;
  onSearch?: (query: string | null) => void;
  onSwitch: (info: { from: string; to: string; reason: string }) => void;
  isCancelled?: () => boolean;
}

export const MAX_ATTEMPTS = 4;
const EMPTY_REPLY = 'El modelo no devolvió texto. Prueba de nuevo o elige otro modelo.';

/** Motivo corto y legible de un fallo, sin datos del proveedor ni de la clave. */
export function failureReason(error: unknown): string {
  if (error instanceof ProviderError) {
    if (error.kind === 'auth') return 'rechazó la API key';
    if (error.kind === 'network') return 'no se pudo conectar';
    if (error.status === 429) return 'alcanzó su límite de uso';
    if (error.status === 402) return 'se quedó sin crédito';
    if (error.status !== undefined && error.status >= 500) return 'tuvo un error del servidor';
    return error.status !== undefined ? `respondió con error ${error.status}` : 'falló';
  }
  if (error instanceof Error && error.message === EMPTY_REPLY) return 'no devolvió texto';
  return 'falló';
}

/**
 * Siguiente modelo a probar: prioriza proveedores que todavía no fallaron y omite
 * los que ya rechazaron la clave o no tienen crédito (otro modelo del mismo proveedor fallaría igual).
 */
function nextCandidate(remaining: ModelCandidate[], dead: Set<ProviderId>, tried: Set<ProviderId>) {
  const usable = remaining.filter(candidate => !dead.has(candidate.provider));
  return usable.find(candidate => !tried.has(candidate.provider)) ?? usable[0];
}

function errorText(error: unknown) {
  return error instanceof Error && error.message ? error.message : 'No se pudo obtener respuesta del modelo. Inténtalo nuevamente.';
}

/**
 * Transmite la respuesta del modelo elegido y, si falla, pasa al siguiente modelo del usuario.
 * Nunca se mezclan textos de dos modelos: si el que falló ya había emitido algo, se avisa con `onReset`.
 */
export async function streamWithFailover(
  input: { primary: ModelCandidate; fallbacks: ModelCandidate[]; messages: ChatTurn[]; events: FailoverEvents; web?: boolean | undefined; reasoning?: boolean | undefined },
  f: typeof fetch = fetch,
): Promise<{ reply: string; usedId: string; usedName: string }> {
  const { events } = input;
  const remaining = [...input.fallbacks];
  const dead = new Set<ProviderId>();
  const tried = new Set<ProviderId>();
  const failedNames: string[] = [];
  let current: ModelCandidate | undefined = input.primary;
  let lastError: unknown;

  for (let attempt = 0; current && attempt < MAX_ATTEMPTS; attempt += 1) {
    let emitted = false;
    let thought = false;
    try {
      const credentials = await current.load();
      const reply = (await streamChatWithFallback({ ...credentials, messages: input.messages, web: input.web, reasoning: input.reasoning, onThinking: text => { if (events.isCancelled?.()) return; thought = true; events.onThinking?.(text); }, onSearch: query => { if (!events.isCancelled?.()) events.onSearch?.(query); } }, text => { emitted = true; events.onDelta(text); }, f)).trim();
      if (!reply) throw new Error(EMPTY_REPLY);
      return { reply, usedId: current.id, usedName: current.name };
    } catch (error) {
      lastError = error;
      failedNames.push(current.name);
      tried.add(current.provider);
      if (error instanceof ProviderError && (error.kind === 'auth' || error.status === 402)) dead.add(current.provider);
      events.onSearch?.(null);
      if (emitted || thought) events.onReset();
      if (events.isCancelled?.()) break;
      const next = nextCandidate(remaining, dead, tried);
      if (!next) break;
      remaining.splice(remaining.indexOf(next), 1);
      events.onSwitch({ from: current.name, to: next.name, reason: failureReason(error) });
      current = next;
    }
  }
  if (failedNames.length <= 1) throw lastError instanceof Error ? lastError : new Error(errorText(lastError));
  throw new Error(`Ningún modelo pudo responder (${failedNames.join(', ')}). Último error: ${errorText(lastError)}`.slice(0, 500));
}
