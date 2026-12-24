import { useQueries } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { loadAppStatus } from '@/lib/google-apps.functions';
import { loadCalendarStatus } from '@/lib/google-calendar.functions';
import { loadGmailStatus } from '@/lib/gmail.functions';
import { DATASET_IDS } from '@/lib/datasets';
import type { PluginId } from '@/lib/plugin-suggestions';
import { useSettings } from './settings-dialog';

/** Plugins conectados y con «Usar en los chats». `null` mientras se consulta. */
export function useActivePlugins(userId: string): PluginId[] | null {
  const { settings } = useSettings();
  const calendar = useServerFn(loadCalendarStatus), gmail = useServerFn(loadGmailStatus), app = useServerFn(loadAppStatus);
  const plugins = [
    { id: 'google-calendar', on: settings.googleCalendar, load: () => calendar() },
    { id: 'gmail', on: settings.gmail, load: () => gmail() },
    { id: 'google-drive', on: settings.googleDrive, load: () => app({ data: { app: 'google-drive' } }) },
    { id: 'google-docs', on: settings.googleDocs, load: () => app({ data: { app: 'google-docs' } }) },
    { id: 'google-sheets', on: settings.googleSheets, load: () => app({ data: { app: 'google-sheets' } }) },
    { id: 'google-slides', on: settings.googleSlides, load: () => app({ data: { app: 'google-slides' } }) },
  ] as const;
  // Mismas claves que la página de plugins: conectar o desconectar actualiza el inicio.
  const results = useQueries({ queries: plugins.map(plugin => ({ queryKey: [plugin.id, userId], queryFn: plugin.load, enabled: !!userId, retry: false })) });
  if (results.some(result => result.isPending)) return null;
  const connected: PluginId[] = plugins.filter((plugin, index) => plugin.on && results[index]?.data?.configured && results[index]?.data?.connected).map(plugin => plugin.id);
  // Los datasets no tienen cuenta: basta con haberlas activado.
  const open = (['grokipedia', 'wikipedia', ...DATASET_IDS] as const).filter(id => settings[id]);
  return [...connected, ...open];
}
