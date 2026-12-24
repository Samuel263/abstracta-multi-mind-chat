import { useEffect, useState, type ReactNode } from 'react';
import { PluginPermission } from './plugin-permission';
import { parseSheetAction } from '@/lib/google-sheets';
import { cancelSheetCard, confirmSheetAction, loadSheetCard, loadSheetTitle } from '@/lib/google-apps.functions';

const saved = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function GoogleSheetCard({ source, streaming = false, messageId }: { source: string; streaming?: boolean; messageId?: string | undefined }) {
  const action = parseSheetAction(source);
  const targetId = !streaming && action?.action === 'append' ? action.spreadsheetId : undefined;
  const [target, setTarget] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'exists' | 'cancelled'>('idle');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const stored = !streaming && action && messageId && saved.test(messageId) ? messageId : undefined;
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const parsed = parseSheetAction(source);
    if (!stored || !parsed) return;
    let live = true;
    loadSheetCard({ data: { messageId: stored, action: parsed } })
      .then(card => { if (live && card.status) { setState(card.status); setUrl(card.url ?? ''); } })
      .catch(() => undefined)
      .finally(() => { if (live) setChecked(true); });
    return () => { live = false; };
  }, [stored, source]);
  useEffect(() => {
    if (!targetId) return;
    let live = true;
    loadSheetTitle({ data: { id: targetId } })
      .then(sheet => { if (live) setTarget(sheet.title); })
      .catch((failure: unknown) => { if (live) setError(failure instanceof Error ? failure.message : 'No se pudo leer la hoja.'); });
    return () => { live = false; };
  }, [targetId]);

  if (!action) return <div className="cal-card cal-note">{streaming ? 'Preparando hoja…' : 'La propuesta de hoja no es válida. Pídela de nuevo.'}</div>;

  async function confirm() {
    if (!action) return;
    setState('saving'); setError('');
    try {
      const result = await confirmSheetAction({ data: { action, ...(stored ? { messageId: stored } : {}) } });
      setState(result.status); setUrl(result.url ?? ''); setError(result.warning ?? '');
    } catch (failure) {
      setState('idle');
      setError(failure instanceof Error ? failure.message : 'No se pudo guardar la hoja.');
    }
  }
  function cancel() {
    setState('cancelled');
    if (stored && action) void cancelSheetCard({ data: { messageId: stored, action } }).catch(() => undefined);
  }
  const appending = action.action === 'append';
  // Sin saber dónde se escribe no se puede confirmar.
  const loading = !!stored && !checked;
  const blocked = streaming || loading || state === 'saving' || (appending && !target);
  const pending = state === 'idle' || state === 'saving';
  const rows: [string, ReactNode][] = [['Hoja', action.action === 'create' ? action.title : target || '…']];
  if (action.action === 'append' && action.sheet) rows.push(['Pestaña', action.sheet]);
  // Se muestran todas las filas: es exactamente lo que se escribirá.
  rows.push(['Filas', <div className="md-table"><table><tbody>{action.rows.map((row, index) => <tr key={index}>{row.map((value, column) => <td key={column}>{String(value)}</td>)}</tr>)}</tbody></table></div>]);
  return (
    <PluginPermission logo="/plugins/google-sheets-2026.svg" ask={appending ? 'Abstract quiere agregar filas a una hoja' : 'Abstract quiere crear una hoja de cálculo'}
      heading={appending ? 'Agregar filas' : 'Nueva hoja de cálculo'} subject={action.action === 'create' ? action.title : target} rows={rows}
      pending={pending} ready={!streaming && !loading} saving={state === 'saving'}
      confirmDisabled={blocked} rejectDisabled={loading || state === 'saving'}
      error={error} status={state === 'cancelled' ? 'Cancelado.' : state === 'exists' ? 'Esta tarjeta ya se había procesado.' : 'Hoja guardada.'}
      link={url ? <a href={url} target="_blank" rel="noopener noreferrer">Abrir en Google Sheets</a> : null}
      onConfirm={() => void confirm()} onReject={cancel} />
  );
}
