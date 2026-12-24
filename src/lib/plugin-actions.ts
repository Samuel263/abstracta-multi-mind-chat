/** Bloques de acción de los plugins y lo que pasa cuando el usuario los responde. */
const BLOCK = /^```(?:calendar-event|gmail-email|google-doc|google-sheet|google-slides)[ \t]*\n[\s\S]*?\n```[ \t]*$/gm;

/** La respuesta termina en su última acción: la IA espera al usuario antes de seguir. */
export function trimAfterActions(reply: string): string {
  const last = [...reply.matchAll(BLOCK)].at(-1);
  return last ? reply.slice(0, last.index + last[0].length) : reply;
}
export const hasActions = (reply: string) => [...reply.matchAll(BLOCK)].length > 0;
export const stripActions = (reply: string) => reply.replace(BLOCK, '').trim();
/** Aún no se ha escrito nada después de la última acción. */
export const awaitsDecision = (content: string) => hasActions(content) && trimAfterActions(content) === content.trimEnd();

export interface ActionOutcome { title: string; rejected: boolean; status: string; url?: string | undefined }

const line = (item: ActionOutcome) => `${item.title}: ${item.rejected ? 'el usuario la rechazó, no se hizo nada' : `el usuario la confirmó. ${item.status}`}`;

/** Lo que recibe el modelo para terminar su respuesta. */
export function resumeNote(outcomes: ActionOutcome[]): string {
  return ['<plugin_result>', ...outcomes.map(item => `- ${line(item)}`), '</plugin_result>', 'Termina tu respuesta anterior en una o dos frases según este resultado. No repitas lo ya dicho ni propongas más acciones.'].join('\n').slice(0, 4000);
}
/** Cierre si el modelo no responde: la acción ya ocurrió y hay que decirlo. */
export const resumeFallback = (outcomes: ActionOutcome[]) => outcomes.map(item => `${item.title}: ${item.rejected ? 'rechazado.' : item.status}`).join('\n\n').slice(0, 2000);

export function withLinks(reply: string, links: string[]): string {
  const missing = links.filter(url => url.startsWith('https://') && !reply.includes(url));
  return [reply, ...missing.map(url => `[Abrir en Google](${url})`)].join('\n\n');
}
