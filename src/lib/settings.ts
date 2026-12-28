import { t } from '@/lib/i18n';
import { z } from 'zod';

/** Cada campo usa `.catch` para que un valor guardado inválido o antiguo vuelva al predeterminado sin romper el resto. */
export const settingsSchema = z.object({
  /** Idioma de la interfaz; `auto` sigue al del navegador. */
  language: z.enum(['auto', 'es', 'en', 'pt', 'fr', 'it', 'de']).catch('auto'),
  theme: z.enum(['system', 'light', 'dark']).catch('system'),
  font: z.enum(['default', 'system', 'serif', 'mono']).catch('default'),
  // 14 era el predeterminado anterior: lo ya guardado con ese valor pasa a 15.
  fontSize: z.number().int().min(12).max(18).catch(15).transform(size => size === 14 ? 15 : size),
  showNameInGreeting: z.boolean().catch(true),
  enterToSend: z.boolean().catch(true),
  autoFailover: z.boolean().catch(true),
  webSearch: z.boolean().catch(false),
  reasoning: z.boolean().catch(false),
  /** Modelos guardados que nunca se usan como respaldo automático. */
  fallbackDisabled: z.array(z.string().uuid()).max(200).catch([]),
  notifyOnComplete: z.boolean().catch(false),
  notifyWhen: z.enum(['background', 'always']).catch('background'),
  seasonalTouches: z.boolean().catch(true),
  /** Incluir la agenda en los chats, si Google Calendar está conectado. */
  googleCalendar: z.boolean().catch(true),
  /** Leer correos cuando la conversación los menciona, si Gmail está conectado. */
  gmail: z.boolean().catch(true),
  googleDrive: z.boolean().catch(true),
  googleDocs: z.boolean().catch(true),
  googleSheets: z.boolean().catch(true),
  googleSlides: z.boolean().catch(true),
  /** Consultar Grokipedia cuando el mensaje la nombra. No necesita cuenta: se activa en Plugins. */
  grokipedia: z.boolean().catch(false),
  /** Igual que Grokipedia, para Wikipedia. */
  wikipedia: z.boolean().catch(false),
  arxiv: z.boolean().catch(false),
  pubmed: z.boolean().catch(false),
  openlibrary: z.boolean().catch(false),
  doaj: z.boolean().catch(false),
  zenodo: z.boolean().catch(false),
  wikidata: z.boolean().catch(false),
  stackoverflow: z.boolean().catch(false),
  hackernews: z.boolean().catch(false),
  huggingface: z.boolean().catch(false),
});
export type Settings = z.infer<typeof settingsSchema>;
export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({});
export function parseSettings(raw: unknown): Settings {
  return settingsSchema.parse(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {});
}

export type SectionId = 'account' | 'general' | 'appearance' | 'models';
export interface SectionDef { id: SectionId; group: string; label: string; description: string }
export const SECTIONS: SectionDef[] = [
  { id: 'account', group: 'Cuenta', label: 'Perfil', description: 'Tu foto y los datos de tu cuenta.' },
  { id: 'general', group: 'Preferencias', label: 'General', description: 'Comportamiento diario del chat.' },
  { id: 'appearance', group: 'Preferencias', label: 'Apariencia', description: 'Configura el tema visual y las preferencias de pantalla.' },
  { id: 'models', group: 'IA', label: 'Modelos y uso', description: 'Cómo usa Panda los modelos que conectaste.' },
];

export type ControlKind = 'theme' | 'select' | 'switch';
export interface SettingDef {
  key: keyof Settings;
  section: SectionId;
  label: string;
  description?: string;
  keywords: string;
  control: ControlKind;
  options?: { value: string; label: string }[];
}
export const SETTING_DEFS: SettingDef[] = [
  { key: 'showNameInGreeting', section: 'general', label: 'Usar mi nombre en los saludos', description: 'La pantalla de inicio puede saludarte por tu nombre.', keywords: 'welcome hello home name bienvenida saludo nombre inicio', control: 'switch' },
  { key: 'enterToSend', section: 'general', label: 'Enviar con Enter', description: 'Desactívalo para enviar con Ctrl/\u2318 + Enter y usar Enter para saltar de línea.', keywords: 'keyboard shortcut return newline submit teclado atajo línea', control: 'switch' },
  { key: 'notifyOnComplete', section: 'general', label: 'Avisarme cuando haya respuesta', description: 'Recibe una notificación del sistema cuando la IA termine, con Panda abierto.', keywords: 'notification alert notificaciones aviso push', control: 'switch' },
  { key: 'notifyWhen', section: 'general', label: 'Cuándo avisar', keywords: 'notification background always notificaciones', control: 'select', options: [
    { value: 'background', label: 'Solo cuando no esté' }, { value: 'always', label: 'Siempre' },
  ] },
  { key: 'theme', section: 'appearance', label: 'Tema', keywords: 'dark light system mode color oscuro claro sistema modo', control: 'theme' },
  { key: 'font', section: 'appearance', label: 'Fuente', keywords: 'typeface serif mono system letra tipografía', control: 'select', options: [
    { value: 'default', label: 'Apple (San Francisco)' }, { value: 'system', label: 'Del sistema' }, { value: 'serif', label: 'Con serifa' }, { value: 'mono', label: 'Monoespaciada' },
  ] },
  { key: 'fontSize', section: 'appearance', label: 'Tamaño de letra', description: 'Tamaño del texto en los mensajes del chat.', keywords: 'text size zoom bigger smaller fuente texto grande pequeño', control: 'select', options: [13, 15, 16, 17, 18].map(size => ({ value: String(size), label: `${size}px` })) },
  { key: 'seasonalTouches', section: 'appearance', label: 'Detalles de temporada', description: 'Escarcha y nieve en el cuadro de mensaje y el logo.', keywords: 'snow frost winter christmas holiday effect nieve escarcha invierno navidad', control: 'switch' },
  { key: 'autoFailover', section: 'models', label: 'Cambio automático de modelo', description: 'Si un modelo falla, se reintenta con tus otros modelos y proveedores guardados.', keywords: 'fallback backup provider retry error switch respaldo proveedor reintentar', control: 'switch' },
];

export function matchesQuery(def: SettingDef, query: string): boolean {
  // Sin tildes: «tamano» también encuentra «Tamaño».
  const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const needle = plain(query.trim());
  // Busca tanto en español como en el idioma elegido.
  const translated = plain(`${t(def.label)} ${def.description ? t(def.description) : ''}`);
  if (translated.includes(needle)) return true;
  if (!needle) return true;
  const section = SECTIONS.find(item => item.id === def.section)?.label ?? '';
  return [def.label, def.description ?? '', def.keywords, section].some(text => plain(text).includes(needle));
}
