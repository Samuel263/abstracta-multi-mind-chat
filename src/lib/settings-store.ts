import { DEFAULT_SETTINGS, parseSettings, type SectionId, type Settings } from './settings';

export const SETTINGS_KEY = 'abstract.settings.v1';
export type SyncState = 'local' | 'syncing' | 'synced' | 'unavailable' | 'error';
export interface SettingsAdapter {
  load(): Promise<{ available: boolean; settings: unknown | null }>;
  save(settings: Settings): Promise<{ available: boolean }>;
}
export interface SettingsState { settings: Settings; open: boolean; section: SectionId; sync: SyncState }

const SAVE_DELAY_MS = 500;
function readLocal(): Settings | null {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(SETTINGS_KEY);
    return raw ? parseSettings(JSON.parse(raw)) : null;
  } catch { return null; }
}
function writeLocal(settings: Settings) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Sin almacenamiento: sigue funcionando en memoria. */ } }

/** Refleja los ajustes visuales en el documento. El tema conserva la clave `theme` que ya lee el resto de la app. */
export function applySettings(settings: Settings) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  try {
    if (settings.theme === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', settings.theme);
  } catch { /* La preferencia sigue aplicándose en esta sesión. */ }
  const light = settings.theme === 'light' || (settings.theme === 'system' && !!window.matchMedia?.('(prefers-color-scheme: light)').matches);
  root.setAttribute('data-theme', light ? 'light' : 'dark');
  root.setAttribute('data-font', settings.font);
  root.style.setProperty('--chat-fs', `${settings.fontSize}px`);
}

let state: SettingsState = { settings: readLocal() ?? DEFAULT_SETTINGS, open: false, section: 'general', sync: 'local' };
let adapter: SettingsAdapter | null = null;
let generation = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
function emit(next: SettingsState) { state = next; listeners.forEach(listener => listener()); }

async function flush(ticket: number, cloud: SettingsAdapter) {
  emit({ ...state, sync: 'syncing' });
  try {
    const result = await cloud.save(state.settings);
    if (ticket === generation) emit({ ...state, sync: result.available ? 'synced' : 'unavailable' });
  } catch { if (ticket === generation) emit({ ...state, sync: 'error' }); }
}
function scheduleSave() {
  const cloud = adapter, ticket = generation;
  if (!cloud) return;
  clearTimeout(timer);
  timer = setTimeout(() => { void flush(ticket, cloud); }, SAVE_DELAY_MS);
}

export const settingsStore = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  getSnapshot(): SettingsState { return state; },
  get(): Settings { return state.settings; },
  /** Cambia uno o varios ajustes: se aplican al instante, se guardan en el dispositivo y luego en la cuenta. */
  update(patch: Partial<Settings>) {
    const next = parseSettings({ ...state.settings, ...patch });
    if (JSON.stringify(next) === JSON.stringify(state.settings)) return;
    emit({ ...state, settings: next, sync: adapter ? state.sync : 'local' });
    applySettings(next); writeLocal(next); scheduleSave();
  },
  /** Guarda ya en la cuenta, sin esperar al retardo. */
  async saveNow() {
    clearTimeout(timer);
    if (adapter) await flush(generation, adapter);
  },
  openPanel(section?: SectionId) { emit({ ...state, open: true, ...(section ? { section } : {}) }); },
  closePanel() { if (state.open) emit({ ...state, open: false }); },
  setSection(section: SectionId) { if (state.section !== section) emit({ ...state, section }); },
  /** Al iniciar sesión, la cuenta manda; si aún no tiene ajustes, se sube lo que ya hay en este dispositivo. */
  async connect(cloud: SettingsAdapter) {
    generation += 1; clearTimeout(timer);
    const ticket = generation;
    adapter = cloud;
    emit({ ...state, sync: 'syncing' });
    try {
      const remote = await cloud.load();
      if (ticket !== generation) return;
      if (!remote.available) { emit({ ...state, sync: 'unavailable' }); return; }
      if (remote.settings) {
        const next = parseSettings(remote.settings);
        emit({ ...state, settings: next, sync: 'synced' });
        applySettings(next); writeLocal(next);
      } else await flush(ticket, cloud);
    } catch { if (ticket === generation) emit({ ...state, sync: 'error' }); }
  },
  disconnect() { generation += 1; adapter = null; clearTimeout(timer); emit({ ...state, open: false, sync: 'local' }); },
  /** Solo para pruebas. */
  reset() { generation += 1; adapter = null; clearTimeout(timer); emit({ settings: readLocal() ?? DEFAULT_SETTINGS, open: false, section: 'general', sync: 'local' }); },
};
