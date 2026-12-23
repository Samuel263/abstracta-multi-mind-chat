import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CalendarDays, X } from 'lucide-react';
import { completeCalendarAuth, loadCalendarStatus, removeCalendar, startCalendarAuth } from '@/lib/google-calendar.functions';
import { settingsStore } from '@/lib/settings-store';
import { alerts } from '@/lib/toast';
import { useSettings } from './settings-dialog';

export const OPEN_PLUGINS_EVENT = 'abstract:open-plugins';

/** Google vuelve a "/" con `code` y `state`; el prefijo evita confundirlo con otros inicios de sesión. */
function readReturn() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const state = params.get('state');
  if (!state?.startsWith('gcal.')) return null;
  return { state, code: params.get('code') };
}

export function PluginsDialog({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const { settings } = useSettings();
  const client = useQueryClient();
  const statusFn = useServerFn(loadCalendarStatus), startFn = useServerFn(startCalendarAuth);
  const completeFn = useServerFn(completeCalendarAuth), removeFn = useServerFn(removeCalendar);
  const key = ['google-calendar', userId];
  const status = useQuery({ queryKey: key, queryFn: () => statusFn(), enabled: open && !!userId });
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const connect = useMutation({ mutationFn: () => startFn({ data: { origin: window.location.origin } }), onSuccess: ({ url }) => window.location.assign(url), onError: error => alerts.error(error.message) });
  const disconnect = useMutation({ mutationFn: () => removeFn(), onSuccess: refresh, onError: error => alerts.error(error.message) });
  const handled = useRef(false);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_PLUGINS_EVENT, show);
    return () => window.removeEventListener(OPEN_PLUGINS_EVENT, show);
  }, []);

  useEffect(() => {
    const back = readReturn();
    if (!userId || !back || handled.current) return;
    handled.current = true;
    window.history.replaceState(window.history.state, '', window.location.pathname);
    setOpen(true);
    if (!back.code) { alerts.error('No se conectó Google Calendar.'); return; }
    completeFn({ data: { origin: window.location.origin, code: back.code, state: back.state } })
      .then(refresh, (error: Error) => alerts.error(error.message));
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = status.data;
  const problem = status.error ? status.error.message
    : data && !data.configured ? 'Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor.'
    : data && !data.available ? 'Falta ejecutar supabase/google_calendar.sql en Supabase.' : '';

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="amd-overlay" />
        <Dialog.Content className="sp sp-plugins" aria-describedby={undefined}>
          <div className="sp-body">
            <Dialog.Close className="sp-x" aria-label="Cerrar plugins"><X size={16} aria-hidden="true" /></Dialog.Close>
            <Dialog.Title className="sp-title">Plugins</Dialog.Title>
            <p className="sp-sub">Conecta tus servicios para que la IA pueda usarlos.</p>
            <div className="sp-card">
              <div className="sp-row">
                <CalendarDays size={20} aria-hidden="true" />
                <div className="sp-txt sp-grow"><strong>Google Calendar</strong><small>La IA ve tus eventos (solo lectura), desde ayer hasta 30 días más. Se envían al proveedor del modelo que uses.</small></div>
                {data?.connected
                  ? <button type="button" className="sp-btn" disabled={disconnect.isPending} onClick={() => disconnect.mutate()}>Desconectar</button>
                  : <button type="button" className="sp-btn" disabled={!data || !!problem || connect.isPending} onClick={() => connect.mutate()}>Conectar</button>}
              </div>
              {data?.connected && <div className="sp-row">
                <div className="sp-txt"><label id="pl-cal">Usar en los chats</label></div>
                <button type="button" role="switch" aria-checked={settings.googleCalendar} aria-labelledby="pl-cal" className="sp-switch" onClick={() => settingsStore.update({ googleCalendar: !settings.googleCalendar })}><i /></button>
              </div>}
              {problem && <p className="sp-error" role="alert">{problem}</p>}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
