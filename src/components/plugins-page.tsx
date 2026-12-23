import { useEffect, useRef, useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, MoreHorizontal, Search } from 'lucide-react';
import { completeGmailAuth, loadGmailStatus, removeGmail, startGmailAuth } from '@/lib/gmail.functions';
import { completeCalendarAuth, loadCalendarStatus, removeCalendar, startCalendarAuth } from '@/lib/google-calendar.functions';
import { settingsStore } from '@/lib/settings-store';
import { alerts } from '@/lib/toast';
import { useSettings } from './settings-dialog';

const PLUGINS = [
  { id: 'google-calendar', prefix: 'gcal.', name: 'Google Calendar', logo: '/plugins/google-calendar.svg', description: 'Deja que la IA lea, cree y edite tus eventos', setting: 'googleCalendar' },
  { id: 'gmail', prefix: 'gmail.', name: 'Gmail', logo: '/plugins/gmail.svg', description: 'Deja que la IA lea tus correos y prepare respuestas', setting: 'gmail' },
] as const;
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
  const calendarFn = useServerFn(completeCalendarAuth), gmailFn = useServerFn(completeGmailAuth);
  const client = useQueryClient();
  const handled = useRef(false);
  useEffect(() => {
    const back = readReturn();
    if (!userId || !back || handled.current) return;
    handled.current = true;
    openPlugins();
    if (!back.code) { alerts.error(`No se conectó ${back.plugin.name}.`); return; }
    const complete = back.plugin.id === 'gmail' ? gmailFn : calendarFn;
    complete({ data: { origin: window.location.origin, code: back.code, state: back.state } })
      .then(() => client.invalidateQueries({ queryKey: statusKey(back.plugin.id, userId) }), (error: Error) => alerts.error(error.message));
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
}

function usePlugin(plugin: Plugin, userId: string, fns: { load: typeof loadCalendarStatus; start: typeof startCalendarAuth; remove: typeof removeCalendar }) {
  const client = useQueryClient();
  const statusFn = useServerFn(fns.load), startFn = useServerFn(fns.start), removeFn = useServerFn(fns.remove);
  const status = useQuery({ queryKey: statusKey(plugin.id, userId), queryFn: () => statusFn(), enabled: !!userId });
  const connect = useMutation({ mutationFn: () => startFn({ data: { origin: window.location.origin } }), onSuccess: ({ url }) => window.location.assign(url), onError: error => alerts.error(error.message) });
  const disconnect = useMutation({ mutationFn: () => removeFn(), onSuccess: () => client.invalidateQueries({ queryKey: statusKey(plugin.id, userId) }), onError: error => alerts.error(error.message) });
  const data = status.data;
  const problem = status.error ? status.error.message
    : data && !data.configured ? 'Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor.'
    : data && !data.available ? 'Falta ejecutar supabase/google_calendar.sql en Supabase.' : '';
  return { plugin, data, connected: !!data?.connected, problem, connect, disconnect };
}

const TABS = ['Todo', 'Conectores'] as const;

export function PluginsPage({ userId }: { userId: string }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Todo');
  const { settings } = useSettings();
  const calendar = usePlugin(PLUGINS[0], userId, { load: loadCalendarStatus, start: startCalendarAuth, remove: removeCalendar });
  const gmail = usePlugin(PLUGINS[1], userId, { load: loadGmailStatus, start: startGmailAuth, remove: removeGmail });
  const needle = query.trim().toLowerCase();
  const found = [calendar, gmail].filter(({ plugin }) => `${plugin.name} ${plugin.description}`.toLowerCase().includes(needle));
  const problems = [...new Set(found.map(item => item.problem).filter(Boolean))];

  const row = ({ plugin, data, connected, problem, connect, disconnect }: (typeof found)[number]) => (
    <div className="pl-row" key={plugin.id}>
      {/* Logos oficiales (paquete @iconify-json/logos). */}
      <img src={plugin.logo} width="28" height="28" alt="" />
      <div className="pl-txt">
        <strong>{plugin.name}</strong>
        <span>{plugin.description}</span>
        <span>Conector · De Abstract</span>
      </div>
      {connected ? (
        <Menu.Root modal={false}>
          <Menu.Trigger asChild><button type="button" className="pl-more" aria-label={`Opciones de ${plugin.name}`}><MoreHorizontal size={18} aria-hidden="true" /></button></Menu.Trigger>
          <Menu.Portal>
            <Menu.Content className="acc-menu" align="end" sideOffset={6} collisionPadding={12}>
              <Menu.CheckboxItem className="acc-item" checked={settings[plugin.setting]} onCheckedChange={on => settingsStore.update({ [plugin.setting]: on })}>
                <span>Usar en los chats</span><Menu.ItemIndicator><Check size={15} aria-hidden="true" /></Menu.ItemIndicator>
              </Menu.CheckboxItem>
              <Menu.Item className="acc-item" disabled={disconnect.isPending} onSelect={() => disconnect.mutate()}><span>Desconectar</span></Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      ) : <button type="button" className="pl-connect" disabled={!data || !!problem || connect.isPending} onClick={() => connect.mutate()}>Conectar</button>}
    </div>
  );
  const mine = found.filter(item => item.connected), others = found.filter(item => !item.connected);

  return (
    <section className="page" aria-labelledby="pl-title">
      <div className="pl-in">
        <h1 id="pl-title">Plugins</h1>
        <div className="pl-bar">
          <label className="pl-search"><Search size={15} aria-hidden="true" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar" aria-label="Buscar plugins" autoComplete="off" /></label>
          <div className="pl-tabs" role="group" aria-label="Tipo de plugin">
            {TABS.map(item => <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}
          </div>
        </div>
        {mine.length > 0 && <><h2>Tus plugins</h2><div className="pl-list">{mine.map(row)}</div></>}
        {others.length > 0 && <><h2>Plugins populares</h2><div className="pl-grid">{others.map(row)}</div></>}
        {problems.map(problem => <p key={problem} className="pl-problem" role="alert">{problem}</p>)}
        {found.length === 0 && <p className="pl-problem">Ningún plugin coincide con tu búsqueda.</p>}
      </div>
    </section>
  );
}
