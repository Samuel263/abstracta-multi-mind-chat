import { z } from 'zod';

/** Cada campo usa `.catch` para que un valor guardado inválido o antiguo vuelva al predeterminado sin romper el resto. */
export const settingsSchema = z.object({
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
  /** Consultar Grokipedia cuando el mensaje la nombra. No necesita cuenta: se activa en Plugins. */
  grokipedia: z.boolean().catch(false),
  /** Igual que Grokipedia, para Wikipedia. */
  wikipedia: z.boolean().catch(false),
});
export type Settings = z.infer<typeof settingsSchema>;
export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({});
export function parseSettings(raw: unknown): Settings {
  return settingsSchema.parse(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {});
}

export type SectionId = 'account' | 'general' | 'appearance' | 'models';
export interface SectionDef { id: SectionId; group: string; label: string; description: string }
export const SECTIONS: SectionDef[] = [
  { id: 'account', group: 'Account', label: 'Profile', description: 'Your photo and account details.' },
  { id: 'general', group: 'Preferences', label: 'General', description: 'Everyday behavior of the chat.' },
  { id: 'appearance', group: 'Preferences', label: 'Appearance', description: 'Configure the visual theme and display preferences.' },
  { id: 'models', group: 'AI', label: 'Models & Usage', description: 'How Abstract uses the models you connected.' },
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
  { key: 'showNameInGreeting', section: 'general', label: 'Use my name in greetings', description: 'The home screen can greet you by your first name.', keywords: 'welcome hello home name', control: 'switch' },
  { key: 'enterToSend', section: 'general', label: 'Send with Enter', description: 'Turn off to send with Ctrl/\u2318 + Enter and use Enter for new lines.', keywords: 'keyboard shortcut return newline submit', control: 'switch' },
  { key: 'notifyOnComplete', section: 'general', label: 'Notify me when a reply is ready', description: 'Get a system notification when the AI finishes, while Abstract is open.', keywords: 'notification alert notificaciones aviso push', control: 'switch' },
  { key: 'notifyWhen', section: 'general', label: 'When to notify', keywords: 'notification background always notificaciones', control: 'select', options: [
    { value: 'background', label: 'Only when I\u2019m away' }, { value: 'always', label: 'Always' },
  ] },
  { key: 'theme', section: 'appearance', label: 'Theme', keywords: 'dark light system mode color', control: 'theme' },
  { key: 'font', section: 'appearance', label: 'Font', keywords: 'typeface serif mono system', control: 'select', options: [
    { value: 'default', label: 'Inter' }, { value: 'system', label: 'System UI' }, { value: 'serif', label: 'Serif' }, { value: 'mono', label: 'Monospace' },
  ] },
  { key: 'fontSize', section: 'appearance', label: 'Font size', description: 'Size of the text in chat messages.', keywords: 'text size zoom bigger smaller', control: 'select', options: [13, 15, 16, 17, 18].map(size => ({ value: String(size), label: `${size}px` })) },
  { key: 'seasonalTouches', section: 'appearance', label: 'Seasonal touches', description: 'Frost and snow on the message box and logo.', keywords: 'snow frost winter christmas holiday effect nieve escarcha', control: 'switch' },
  { key: 'autoFailover', section: 'models', label: 'Automatic model failover', description: 'If a model fails, retry with your other saved models and providers.', keywords: 'fallback backup provider retry error switch', control: 'switch' },
];

export function matchesQuery(def: SettingDef, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const section = SECTIONS.find(item => item.id === def.section)?.label ?? '';
  return [def.label, def.description ?? '', def.keywords, section].some(text => text.toLowerCase().includes(needle));
}
