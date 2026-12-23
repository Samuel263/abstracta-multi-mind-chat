import { useEffect, useState } from 'react';
import { parseCalendarAction } from '@/lib/calendar-action';
import { confirmCalendarAction, loadCalendarEvent } from '@/lib/google-calendar.functions';

function format(value: string) {
  const allDay = value.length === 10;
  // Las horas propuestas son locales: se muestran tal cual, sin convertir.
  return new Intl.DateTimeFormat('es-CL', { dateStyle: 'full', ...(allDay ? {} : { timeStyle: 'short' }) }).format(new Date(allDay ? `${value}T12:00:00` : value));
}

const time = (value: string) => new Intl.DateTimeFormat('es-CL', { timeStyle: 'short' }).format(new Date(value));

const DONE = { created: 'Evento creado.', updated: 'Evento actualizado.', exists: 'Ya estaba en tu calendario.' };

export function CalendarActionCard({ source, streaming = false }: { source: string; streaming?: boolean }) {
  const action = parseCalendarAction(source);
  const eventId = !streaming && action?.action === 'update' ? action.id : undefined;
  const [current, setCurrent] = useState<{ title: string; start: string } | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'cancelled' | keyof typeof DONE>('idle');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!eventId) return;
    let live = true;
    loadCalendarEvent({ data: { id: eventId } })
      .then(event => { if (live) setCurrent(event); })
      .catch((failure: unknown) => { if (live) setError(failure instanceof Error ? failure.message : 'No se pudo leer el evento.'); });
    return () => { live = false; };
  }, [eventId]);

  if (!action) return <div className="cal-card cal-note">{streaming ? 'Preparando evento…' : 'La propuesta de evento no es válida. Pídela de nuevo.'}</div>;

  async function confirm() {
    if (!action) return;
    setState('saving'); setError('');
    try {
      const result = await confirmCalendarAction({ data: { action, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } });
      setState(result.status);
    } catch (failure) {
      setState('idle');
      setError(failure instanceof Error ? failure.message : 'No se pudo guardar el evento.');
    }
  }
  const editing = action.action === 'update';
  // Sin saber qué evento se edita no se puede confirmar.
  const blocked = streaming || state === 'saving' || (editing && !current);
  return (
    <div className="cal-card">
      <div className="cal-head"><img src="/plugins/google-calendar.svg" width="18" height="18" alt="" />{editing ? 'Editar evento' : 'Nuevo evento'}</div>
      {editing && current && <div className="cal-note">{current.title}{current.start && ` · ${format(current.start.slice(0, current.start.includes('T') ? 16 : 10))}`}</div>}
      {action.title && <div className="cal-title">{action.title}</div>}
      {action.start && <div>{format(action.start)}{action.end && action.end !== action.start && ` → ${action.end.length > 10 && action.end.slice(0, 10) === action.start.slice(0, 10) ? time(action.end) : format(action.end)}`}{!action.end && action.start.length > 10 && ' (1 hora)'}</div>}
      {action.location !== undefined && (action.location || editing) && <div className="cal-note">Lugar: {action.location || '(se borra)'}</div>}
      {action.description !== undefined && (action.description || editing) && <div className="cal-note">{action.description || 'Descripción: (se borra)'}</div>}
      {error && <div role="alert" className="cal-error">{error}</div>}
      {state === 'cancelled' ? <div className="cal-note">Cancelado.</div>
        : state === 'idle' || state === 'saving'
          ? <div className="cal-actions">
              <button type="button" className="cal-ok" disabled={blocked} onClick={() => void confirm()}>{state === 'saving' ? 'Guardando…' : 'Confirmar'}</button>
              <button type="button" disabled={state === 'saving'} onClick={() => setState('cancelled')}>Cancelar</button>
            </div>
          : <div role="status" className="cal-note">{DONE[state]}</div>}
    </div>
  );
}
