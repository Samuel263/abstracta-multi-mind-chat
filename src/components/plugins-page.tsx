import { t } from '@/lib/i18n';
import { useEffect, useRef, useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, MoreHorizontal, Search } from 'lucide-react';
import { completeGmailAuth, loadGmailStatus, removeGmail, startGmailAuth } from '@/lib/gmail.functions';
import { completeAppAuth, loadAppStatus, removeApp, startAppAuth } from '@/lib/google-apps.functions';
import { completeCalendarAuth, loadCalendarStatus, removeCalendar, startCalendarAuth } from '@/lib/google-calendar.functions';
import { DATASET_IDS } from '@/lib/datasets';
import { settingsStore } from '@/lib/settings-store';
import { alerts } from '@/lib/toast';
import { useSettings } from './settings-dialog';

const PLUGINS = [
  { id: 'google-calendar', prefix: 'gcal.', name: 'Google Calendar', logo: '/plugins/google-calendar.svg', description: 'Deja que la IA lea, cree y edite tus eventos', setting: 'googleCalendar' },
  { id: 'gmail', prefix: 'gmail.', name: 'Gmail', logo: '/plugins/gmail.svg', description: 'Deja que la IA lea tus correos y prepare respuestas', setting: 'gmail' },
  { id: 'google-drive', prefix: 'gdrive.', name: 'Google Drive', logo: '/plugins/google-drive.svg', description: 'Deja que la IA busque y lea tus archivos', setting: 'googleDrive' },
  { id: 'google-docs', prefix: 'gdocs.', name: 'Google Docs', logo: '/plugins/google-docs-2026.svg', description: 'Deja que la IA lea, cree y amplíe documentos', setting: 'googleDocs' },
  { id: 'google-sheets', prefix: 'gsheets.', name: 'Google Sheets', logo: '/plugins/google-sheets-2026.svg', description: 'Deja que la IA lea, cree y amplíe hojas de cálculo', setting: 'googleSheets' },
  { id: 'google-slides', prefix: 'gslides.', name: 'Google Slides', logo: '/plugins/google-slides-2026.webp', description: 'Deja que la IA lea, cree y amplíe presentaciones', setting: 'googleSlides' },
  { id: 'grokipedia', prefix: 'grokipedia.', name: 'Grokipedia', logo: '/plugins/grokipedia.svg', description: 'Consulta la enciclopedia cuando la nombras', setting: 'grokipedia' },
  { id: 'wikipedia', prefix: 'wikipedia.', name: 'Wikipedia', logo: '/plugins/wikipedia.svg', description: 'Consulta la enciclopedia libre cuando la nombras', setting: 'wikipedia' },
  { id: 'arxiv', prefix: 'arxiv.', name: 'arXiv', logo: '/plugins/arxiv.svg', description: 'Consulta artículos científicos cuando la nombras', setting: 'arxiv' },
  { id: 'pubmed', prefix: 'pubmed.', name: 'PubMed', logo: '/plugins/pubmed.svg', description: 'Consulta estudios de medicina y salud cuando la nombras', setting: 'pubmed' },
  { id: 'openlibrary', prefix: 'openlibrary.', name: 'Open Library', logo: '/plugins/openlibrary.svg', description: 'Consulta libros y autores cuando la nombras', setting: 'openlibrary' },
  { id: 'doaj', prefix: 'doaj.', name: 'DOAJ', logo: '/plugins/doaj.svg', description: 'Consulta revistas de acceso abierto cuando la nombras', setting: 'doaj' },
  { id: 'zenodo', prefix: 'zenodo.', name: 'Zenodo', logo: '/plugins/zenodo.svg', description: 'Consulta datos y software de investigación cuando la nombras', setting: 'zenodo' },
  { id: 'wikidata', prefix: 'wikidata.', name: 'Wikidata', logo: '/plugins/wikidata.svg', description: 'Consulta datos estructurados cuando la nombras', setting: 'wikidata' },
  { id: 'stackoverflow', prefix: 'stackoverflow.', name: 'Stack Overflow', logo: '/plugins/stackoverflow.svg', description: 'Consulta preguntas y respuestas de programación cuando la nombras', setting: 'stackoverflow' },
  { id: 'hackernews', prefix: 'hackernews.', name: 'Hacker News', logo: '/plugins/hackernews.svg', description: 'Consulta noticias y debates de tecnología cuando la nombras', setting: 'hackernews' },
  { id: 'huggingface', prefix: 'huggingface.', name: 'Hugging Face', logo: '/plugins/huggingface.svg', description: 'Consulta modelos y datasets de IA cuando la nombras', setting: 'huggingface' },
] as const;
/** Fuentes de consulta sin cuenta: van en su propia sección. */
const DATASET_PLUGINS = ['grokipedia', 'wikipedia', ...DATASET_IDS] as const;
type DatasetPlugin = (typeof DATASET_PLUGINS)[number];
const isDataset = (id: string): id is DatasetPlugin => (DATASET_PLUGINS as readonly string[]).includes(id);
type Plugin = (typeof PLUGINS)[number];
const statusKey = (plugin: string, userId: string) => [plugin, userId];

/** Google vuelve a "/" con `code` y `state`; el prefijo evita confundirlo con otros inicios de sesión. */
function readReturn() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const state = params.get('state');
  const plugin = PLUGINS.find(item => state?.startsWith(item.prefix));
  return state && plugin ? { plugin, state, code: params.get('code') } : null;
}

/** Termina la conexión al volver de Google y lleva a la página de plugins. */
export function usePluginReturn(userId: string, openPlugins: () => void) {
  const calendarFn = useServerFn(completeCalendarAuth), gmailFn = useServerFn(completeGmailAuth), appFn = useServerFn(completeAppAuth);
  const client = useQueryClient();
  const handled = useRef(false);
  useEffect(() => {
    const back = readReturn();
    if (!userId || !back || handled.current) return;
    handled.current = true;
    openPlugins();
    if (!back.code) { alerts.error(t(`No se conectó ${back.plugin.name}.`)); return; }
    const data = { origin: window.location.origin, code: back.code, state: back.state };
    const done: Promise<unknown> = back.plugin.id === 'gmail' ? gmailFn({ data })
      : back.plugin.id === 'google-calendar' ? calendarFn({ data })
      : !isDataset(back.plugin.id) ? appFn({ data: { ...data, app: back.plugin.id } }) : Promise.resolve();
    done.then(() => client.invalidateQueries({ queryKey: statusKey(back.plugin.id, userId) }), (error: Error) => alerts.error(error.message));
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
}

interface PluginApi {
  load: () => Promise<{ configured: boolean; available: boolean; connected: boolean }>;
  start: (origin: string) => Promise<{ url: string }>;
  remove: () => Promise<unknown>;
}

function usePlugin(plugin: Plugin, userId: string, api: PluginApi) {
  const client = useQueryClient();
  const status = useQuery({ queryKey: statusKey(plugin.id, userId), queryFn: api.load, enabled: !!userId });
  const connect = useMutation({ mutationFn: () => api.start(window.location.origin), onSuccess: ({ url }) => window.location.assign(url), onError: error => alerts.error(error.message) });
  const disconnect = useMutation({ mutationFn: api.remove, onSuccess: () => client.invalidateQueries({ queryKey: statusKey(plugin.id, userId) }), onError: error => alerts.error(error.message) });
  const data = status.data;
  const problem = status.error ? status.error.message
    : data && !data.configured ? t('Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor.')
    : data && !data.available ? t('Falta ejecutar supabase/google_calendar.sql en Supabase.') : '';
  return { plugin, data, connected: !!data?.connected, problem, connect, disconnect, loading: status.isPending };
}

const TABS = ['Todo', 'Conectores', 'Datasets'] as const;

/** Misma forma que las filas reales, para que nada se mueva al terminar de cargar. */
function Skeleton() {
  return (
    <div role="status" aria-label={t('Cargando…')}>
      <div className="pl-sk pl-sk-title" />
      <div className="pl-bar" aria-hidden="true"><div className="pl-sk pl-sk-search" /><div className="pl-sk pl-sk-tabs" /></div>
      <div className="pl-sk pl-sk-head" />
      <div className="pl-grid" aria-hidden="true">
        {PLUGINS.map(plugin => (
          <div className="pl-row" key={plugin.id}>
            <i className="pl-sk pl-sk-logo" />
            <div className="pl-txt"><i className="pl-sk pl-sk-name" /><i className="pl-sk pl-sk-line" /><i className="pl-sk pl-sk-meta" /></div>
            <i className="pl-sk pl-sk-btn" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PluginsPage({ userId }: { userId: string }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Todo');
  const { settings } = useSettings();
  const calendarLoad = useServerFn(loadCalendarStatus), calendarStart = useServerFn(startCalendarAuth), calendarRemove = useServerFn(removeCalendar);
  const gmailLoad = useServerFn(loadGmailStatus), gmailStart = useServerFn(startGmailAuth), gmailRemove = useServerFn(removeGmail);
  const appLoad = useServerFn(loadAppStatus), appStart = useServerFn(startAppAuth), appRemove = useServerFn(removeApp);
  const appApi = (app: 'google-drive' | 'google-docs' | 'google-sheets' | 'google-slides'): PluginApi => ({
    load: () => appLoad({ data: { app } }), start: origin => appStart({ data: { app, origin } }), remove: () => appRemove({ data: { app } }),
  });
  const calendar = usePlugin(PLUGINS[0], userId, { load: () => calendarLoad(), start: origin => calendarStart({ data: { origin } }), remove: () => calendarRemove() });
  const gmail = usePlugin(PLUGINS[1], userId, { load: () => gmailLoad(), start: origin => gmailStart({ data: { origin } }), remove: () => gmailRemove() });
  const drive = usePlugin(PLUGINS[2], userId, appApi('google-drive'));
  const docs = usePlugin(PLUGINS[3], userId, appApi('google-docs'));
  const sheets = usePlugin(PLUGINS[4], userId, appApi('google-sheets'));
  const slides = usePlugin(PLUGINS[5], userId, appApi('google-slides'));
  // Sin cuenta: conectar es solo activar el ajuste.
  const open = (plugin: Plugin, setting: DatasetPlugin) => ({
    plugin, data: { configured: true, available: true, connected: settings[setting] }, connected: settings[setting], problem: '', loading: false,
    connect: { isPending: false, mutate: () => settingsStore.update({ [setting]: true }) },
    disconnect: { isPending: false, mutate: () => settingsStore.update({ [setting]: false }) },
  });
  const needle = query.trim().toLowerCase();
  const found = [calendar, gmail, drive, docs, sheets, slides, ...PLUGINS.flatMap(plugin => isDataset(plugin.id) ? [open(plugin, plugin.id)] : [])]
    .filter(({ plugin }) => tab === 'Todo' || isDataset(plugin.id) === (tab === 'Datasets')).filter(({ plugin }) => `${plugin.name} ${plugin.description} ${t(plugin.description)}`.toLowerCase().includes(needle));
  const problems = [...new Set(found.map(item => item.problem).filter(Boolean))];

  const row = ({ plugin, data, connected, problem, connect, disconnect }: (typeof found)[number]) => (
    <div className="pl-row" key={plugin.id}>
      {/* Logos oficiales (paquete @iconify-json/logos). */}
      <img src={plugin.logo} width="28" height="28" alt="" />
      <div className="pl-txt">
        <strong>{plugin.name}</strong>
        <span>{t(plugin.description)}</span>
        <span>{t(isDataset(plugin.id) ? 'Dataset · De Abstract' : 'Conector · De Abstract')}</span>
      </div>
      {connected ? (
        <Menu.Root modal={false}>
          <Menu.Trigger asChild><button type="button" className="pl-more" aria-label={t(`Opciones de ${plugin.name}`)}><MoreHorizontal size={18} aria-hidden="true" /></button></Menu.Trigger>
          <Menu.Portal>
            <Menu.Content className="acc-menu" align="end" sideOffset={6} collisionPadding={12}>
              {!isDataset(plugin.id) && <Menu.CheckboxItem className="acc-item" checked={settings[plugin.setting]} onCheckedChange={on => settingsStore.update({ [plugin.setting]: on })}>
                <span>{t("Usar en los chats")}</span><Menu.ItemIndicator><Check size={15} aria-hidden="true" /></Menu.ItemIndicator>
              </Menu.CheckboxItem>}
              <Menu.Item className="acc-item" disabled={disconnect.isPending} onSelect={() => disconnect.mutate()}><span>{t("Desconectar")}</span></Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      ) : <button type="button" className="pl-connect" disabled={!data || !!problem || connect.isPending} onClick={() => connect.mutate()}>{t("Conectar")}</button>}
    </div>
  );
  // Hasta saber qué está conectado no se puede repartir en secciones: así las filas no saltan de lugar.
  const loading = [calendar, gmail, drive, docs, sheets, slides].some(item => item.loading);
  const mine = found.filter(item => item.connected), others = found.filter(item => !item.connected && !isDataset(item.plugin.id));
  const datasets = found.filter(item => !item.connected && isDataset(item.plugin.id));

  return (
    <section className="page" aria-label={t('Plugins')}>
      <div className="pl-in">
        {loading ? <Skeleton /> : <>
          <h1>{t("Plugins")}</h1>
          <div className="pl-bar">
            <label className="pl-search"><Search size={15} aria-hidden="true" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Buscar')} aria-label={t('Buscar plugins')} autoComplete="off" /></label>
            <div className="pl-tabs" role="group" aria-label={t('Tipo de plugin')}>
              {TABS.map(item => <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)}>{t(item)}</button>)}
            </div>
          </div>
          {mine.length > 0 && <><h2>{t(tab === 'Datasets' ? 'Tus datasets' : 'Tus plugins')}</h2><div className="pl-list">{mine.map(row)}</div></>}
          {others.length > 0 && <><h2>{t("Plugins populares")}</h2><div className="pl-grid">{others.map(row)}</div></>}
          {datasets.length > 0 && <><h2>{t("Datasets")}</h2><div className="pl-grid">{datasets.map(row)}</div></>}
          {problems.map(problem => <p key={problem} className="pl-problem" role="alert">{t(problem)}</p>)}
          {found.length === 0 && <p className="pl-problem">{t("Ningún plugin coincide con tu búsqueda.")}</p>}
        </>}
      </div>
    </section>
  );
}
