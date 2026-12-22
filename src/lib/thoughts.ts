/** Los pensamientos no van a la base de datos: se guardan en este dispositivo, ligados a su respuesta. */
const PREFIX = 'abstract.thoughts.v1:';
const MAX_CHARS = 30_000;

function key(chatId: string, reply: string) {
  let hash = 5381;
  for (const char of reply.trim()) hash = ((hash * 33) ^ char.codePointAt(0)!) >>> 0;
  return `${PREFIX}${chatId}:${hash}`;
}
export function saveThoughts(chatId: string, reply: string, thinking: string, seconds = 0) {
  if (!thinking) return;
  try {
    localStorage.setItem(key(chatId, reply), thinking.slice(0, MAX_CHARS));
    if (seconds) localStorage.setItem(`${key(chatId, reply)}:s`, String(seconds));
  } catch { /* Sin espacio: solo no se conservan. */ }
}
export function loadThoughts(chatId: string, reply: string): string {
  try { return localStorage.getItem(key(chatId, reply)) ?? ''; } catch { return ''; }
}
export function loadThoughtSeconds(chatId: string, reply: string): number {
  try { return Number(localStorage.getItem(`${key(chatId, reply)}:s`)) || 0; } catch { return 0; }
}
export function clearThoughts() {
  try { Object.keys(localStorage).filter(item => item.startsWith(PREFIX)).forEach(item => localStorage.removeItem(item)); } catch { /* Sin almacenamiento. */ }
}
