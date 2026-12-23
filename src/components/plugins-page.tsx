import { useEffect, useRef, useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, MoreHorizontal, Search } from 'lucide-react';
import { completeCalendarAuth, loadCalendarStatus, removeCalendar, startCalendarAuth } from '@/lib/google-calendar.functions';
import { settingsStore } from '@/lib/settings-store';
import { alerts } from '@/lib/toast';
import { useSettings } from './settings-dialog';

const statusKey = (userId: string) => ['google-calendar', userId];

/** Google vuelve a "/" con `code` y `state`; el prefijo evita confundirlo con otros inicios de sesión. */
function readReturn() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const state = params.get('state');
  if (!state?.startsWith('gcal.')) return null;
  return { state, code: params.get('code') };
}

/** Termina la conexión al volver de Google y lleva a la página de plugins. */
export function useCalendarReturn(userId: string, openPlugins: () => void) {
  const completeFn = useServerFn(completeCalendarAuth);
  const client = useQueryClient();
  const handled = useRef(false);
  useEffect(() => {
    const back = readReturn();
    if (!userId || !back || handled.current) return;
    handled.current = true;
    openPlugins();
    if (!back.code) { alerts.error('No se conectó Google Calendar.'); return; }
    completeFn({ data: { origin: window.location.origin, code: back.code, state: back.state } })
      .then(() => client.invalidateQueries({ queryKey: statusKey(userId) }), (error: Error) => alerts.error(error.message));
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
}

const CalendarIcon = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
    <rect x="3" y="4" width="22" height="21" rx="5" fill="#fff" stroke="#3b74e8" strokeWidth="1.8" />
    <path d="M3 11V9a5 5 0 0 1 5-5h12a5 5 0 0 1 5 5v2Z" fill="#3b74e8" />
    <g fill="#3b74e8"><circle cx="9" cy="16" r="1.6" /><circle cx="14" cy="16" r="1.6" /><circle cx="19" cy="16" r="1.6" /><circle cx="9" cy="20.5" r="1.6" /><circle cx="14" cy="20.5" r="1.6" /></g>
  </svg>
);

const PLUGIN = { name: 'Google Calendar', description: 'Deja que la IA lea tus eventos y tu agenda', by: 'Conector · De Abstract' };
const TABS = ['Todo', 'Conectores'] as const;

export function PluginsPage({ userId }: { userId: string }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Todo');
  const { settings } = useSettings();
  const client = useQueryClient();
  const statusFn = useServerFn(loadCalendarStatus), startFn = useServerFn(startCalendarAuth), removeFn = useServerFn(removeCalendar);
  const status = useQuery({ queryKey: statusKey(userId), queryFn: () => statusFn(), enabled: !!userId });
  const connect = useMutation({ mutationFn: () => startFn({ data: { origin: window.location.origin } }), onSuccess: ({ url }) => window.location.assign(url), onError: error => alerts.error(error.message) });
  const disconnect = useMutation({ mutationFn: () => removeFn(), onSuccess: () => client.invalidateQueries({ queryKey: statusKey(userId) }), onError: error => alerts.error(error.message) });

  const data = status.data;
  const connected = !!data?.connected;
  const problem = status.error ? status.error.message
    : data && !data.configured ? 'Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor.'
    : data && !data.available ? 'Falta ejecutar supabase/google_calendar.sql en Supabase.' : '';
  const found = `${PLUGIN.name} ${PLUGIN.description}`.toLowerCase().includes(query.trim().toLowerCase());

  const row = (
    <div className="pl-row">
      <CalendarIcon />
      <div className="pl-txt">
        <strong>{PLUGIN.name}</strong>
        <span>{PLUGIN.description}</span>
        <span>{PLUGIN.by}</span>
      </div>
      {connected ? (
        <Menu.Root modal={false}>
          <Menu.Trigger asChild><button type="button" className="pl-more" aria-label="Opciones de Google Calendar"><MoreHorizontal size={18} aria-hidden="true" /></button></Menu.Trigger>
          <Menu.Portal>
            <Menu.Content className="acc-menu" align="end" sideOffset={6} collisionPadding={12}>
              <Menu.CheckboxItem className="acc-item" checked={settings.googleCalendar} onCheckedChange={on => settingsStore.update({ googleCalendar: on })}>
                <span>Usar en los chats</span><Menu.ItemIndicator><Check size={15} aria-hidden="true" /></Menu.ItemIndicator>
              </Menu.CheckboxItem>
              <Menu.Item className="acc-item" disabled={disconnect.isPending} onSelect={() => disconnect.mutate()}><span>Desconectar</span></Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      ) : <button type="button" className="pl-connect" disabled={!data || !!problem || connect.isPending} onClick={() => connect.mutate()}>Conectar</button>}
    </div>
  );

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
        {found ? <>
          <h2>{connected ? 'Tus plugins' : 'Plugins populares'}</h2>
          <div className={connected ? 'pl-list' : 'pl-grid'}>{row}</div>
          {problem && <p className="pl-problem" role="alert">{problem}</p>}
        </> : <p className="pl-problem">Ningún plugin coincide con tu búsqueda.</p>}
      </div>
    </section>
  );
}
