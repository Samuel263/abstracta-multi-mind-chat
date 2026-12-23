import { useEffect, useState } from 'react';
import { parseDocAction } from '@/lib/google-docs-action';
import { cancelDocCard, confirmDocAction, loadDocCard, loadDocTitle } from '@/lib/google-apps.functions';

const saved = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function GoogleDocCard({ source, streaming = false, messageId }: { source: string; streaming?: boolean; messageId?: string | undefined }) {
  const action = parseDocAction(source);
  const targetId = !streaming && action?.action === 'append' ? action.documentId : undefined;
  const [target, setTarget] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'exists' | 'cancelled'>('idle');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const stored = !streaming && action && messageId && saved.test(messageId) ? messageId : undefined;
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const parsed = parseDocAction(source);
    if (!stored || !parsed) return;
    let live = true;
    loadDocCard({ data: { messageId: stored, action: parsed } })
      .then(card => { if (live && card.status) { setState(card.status); setUrl(card.url ?? ''); } })
      .catch(() => undefined)
      .finally(() => { if (live) setChecked(true); });
    return () => { live = false; };
  }, [stored, source]);
  useEffect(() => {
    if (!targetId) return;
    let live = true;
    loadDocTitle({ data: { id: targetId } })
      .then(doc => { if (live) setTarget(doc.title); })
      .catch((failure: unknown) => { if (live) setError(failure instanceof Error ? failure.message : 'No se pudo leer el documento.'); });
    return () => { live = false; };
  }, [targetId]);

  if (!action) return <div className="cal-card cal-note">{streaming ? 'Preparando documento…' : 'La propuesta de documento no es válida. Pídela de nuevo.'}</div>;

  async function confirm() {
    if (!action) return;
    setState('saving'); setError('');
    try {
      const result = await confirmDocAction({ data: { action, ...(stored ? { messageId: stored } : {}) } });
      setState(result.status); setUrl(result.url ?? ''); setError(result.warning ?? '');
    } catch (failure) {
      setState('idle');
      setError(failure instanceof Error ? failure.message : 'No se pudo guardar el documento.');
    }
  }
  function cancel() {
    setState('cancelled');
    if (stored && action) void cancelDocCard({ data: { messageId: stored, action } }).catch(() => undefined);
  }
  const appending = action.action === 'append';
  // Sin saber en qué documento se escribe no se puede confirmar.
  const blocked = streaming || (!!stored && !checked) || state === 'saving' || (appending && !target);
  return (
    <div className="cal-card">
      <div className="cal-head"><img src="/plugins/google-docs-2026.svg" width="18" height="18" alt="" />{appending ? 'Añadir al documento' : 'Nuevo documento'}</div>
      <div className="cal-title">{action.action === 'create' ? action.title : target}</div>
      <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 240, overflowY: 'auto' }}>{action.content}</div>
      {error && <div role="alert" className="cal-error">{error}</div>}
      {state === 'idle' || state === 'saving'
        ? <div className="cal-actions">
            <button type="button" className="cal-ok" disabled={blocked} onClick={() => void confirm()}>{state === 'saving' ? 'Guardando…' : 'Confirmar'}</button>
            <button type="button" disabled={state === 'saving' || (!!stored && !checked)} onClick={cancel}>Cancelar</button>
          </div>
        : <div role="status" className="cal-note">{state === 'cancelled' ? 'Cancelado.' : state === 'exists' ? 'Esta tarjeta ya se había procesado.' : 'Documento guardado.'}</div>}
      {url && <a href={url} target="_blank" rel="noopener noreferrer">Abrir en Google Docs</a>}
    </div>
  );
}
