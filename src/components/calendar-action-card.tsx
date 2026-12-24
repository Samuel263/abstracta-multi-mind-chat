import { dateLocale, t } from '@/lib/i18n';
import { useEffect, useState } from 'react';
import { PluginPermission } from './plugin-permission';
import { parseCalendarAction } from '@/lib/calendar-action';
import { cancelCalendarCard, confirmCalendarAction, loadCalendarCard, loadCalendarEvent } from '@/lib/google-calendar.functions';

function format(value: string) {
  const allDay = value.length === 10;
  // Las horas propuestas son locales: se muestran tal cual, sin convertir.
  return new Intl.DateTimeFormat(dateLocale(), { dateStyle: 'full', ...(allDay ? {} : { timeStyle: 'short' }) }).format(new Date(allDay ? `${value}T12:00:00` : value));
}

const time = (value: string) => new Intl.DateTimeFormat(dateLocale(), { timeStyle: 'short' }).format(new Date(value));

const DONE = { confirmed: 'Confirmado.', created: 'Evento creado.', updated: 'Evento actualizado.', exists: 'Ya estaba en tu calendario.' };

const saved = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function CalendarActionCard({ source, streaming = false, messageId }: { source: string; streaming?: boolean; messageId?: string | undefined }) {
  const action = parseCalendarAction(source);
  const eventId = !streaming && action?.action === 'update' ? action.id : undefined;
  const [current, setCurrent] = useState<{ title: string; start: string } | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'cancelled' | keyof typeof DONE>('idle');
  const [error, setError] = useState('');
  // Los chats en incógnito no tienen mensajes guardados: no se anota nada.
  const stored = !streaming && action && messageId && saved.test(messageId) ? messageId : undefined;
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const parsed = parseCalendarAction(source);
    if (!stored || !parsed) return;
    let live = true;
    loadCalendarCard({ data: { messageId: stored, action: parsed } })
      .then(({ status }) => { if (live && status) setState(status); })
      .catch(() => undefined)
      .finally(() => { if (live) setChecked(true); });
    return () => { live = false; };
  }, [stored, source]);
  useEffect(() => {
    if (!eventId) return;
    let live = true;
    loadCalendarEvent({ data: { id: eventId } })
      .then(event => { if (live) setCurrent(event); })
      .catch((failure: unknown) => { if (live) setError(failure instanceof Error ? failure.message : t('No se pudo leer el evento.')); });
    return () => { live = false; };
  }, [eventId]);

  if (!action) return streaming ? null : <div className="cal-note">{t('La propuesta de evento no es válida. Pídela de nuevo.')}</div>;

  async function confirm() {
    if (!action) return;
    setState('saving'); setError('');
    try {
      const result = await confirmCalendarAction({ data: { action, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(stored ? { messageId: stored } : {}) } });
      setState(result.status);
    } catch (failure) {
      setState('idle');
      setError(failure instanceof Error ? failure.message : t('No se pudo guardar el evento.'));
    }
  }
  function cancel() {
    setState('cancelled');
    if (stored && action) void cancelCalendarCard({ data: { messageId: stored, action } }).catch(() => undefined);
  }
  const editing = action.action === 'update';
  // Sin saber qué evento se edita no se puede confirmar.
  const loading = !!stored && !checked;
  const blocked = streaming || loading || state === 'saving' || (editing && !current);
  const rows: [string, string][] = [];
  if (editing && current) rows.push(['Evento', `${current.title}${current.start ? ` · ${format(current.start.slice(0, current.start.includes('T') ? 16 : 10))}` : ''}`]);
  if (action.title) rows.push(['Título', action.title]);
  if (action.start) rows.push(['Fecha', `${format(action.start)}${action.end && action.end !== action.start ? ` → ${action.end.length > 10 && action.end.slice(0, 10) === action.start.slice(0, 10) ? time(action.end) : format(action.end)}` : ''}${!action.end && action.start.length > 10 ? ' (1 hora)' : ''}`]);
  if (action.location !== undefined && (action.location || editing)) rows.push(['Lugar', action.location || '(se borra)']);
  if (action.description !== undefined && (action.description || editing)) rows.push(['Descripción', action.description || '(se borra)']);
  return (
    <PluginPermission logo="/plugins/google-calendar.svg" ask={editing ? t('Abstract quiere editar un evento') : t('Abstract quiere crear un evento')}
      heading={editing ? t('Editar evento') : t('Nuevo evento')} subject={action.title ?? current?.title} rows={rows}
      pending={state === 'idle' || state === 'saving'} ready={!streaming && !loading} saving={state === 'saving'}
      confirmDisabled={blocked} rejectDisabled={loading || state === 'saving'}
      error={error} status={state === 'idle' || state === 'saving' ? '' : state === 'cancelled' ? t('Cancelado.') : DONE[state]}
      onConfirm={() => void confirm()} onReject={cancel} />
  );
}
