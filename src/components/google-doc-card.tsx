import { useEffect, useState, type ReactNode } from 'react';
import { PluginPermission } from './plugin-permission';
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
  // Sin saber dónde se escribe no se puede confirmar.
  const loading = !!stored && !checked;
  const blocked = streaming || loading || state === 'saving' || (appending && !target);
  const pending = state === 'idle' || state === 'saving';
  const rows: [string, ReactNode][] = [['Documento', action.action === 'create' ? action.title : target || '…'], ['Contenido', action.content]];
  return (
    <PluginPermission logo="/plugins/google-docs-2026.svg" ask={appending ? 'Abstract quiere añadir texto a un documento' : 'Abstract quiere crear un documento'}
      heading={appending ? 'Añadir al documento' : 'Nuevo documento'} subject={action.action === 'create' ? action.title : target} rows={rows}
      pending={pending} ready={!streaming && !loading} saving={state === 'saving'}
      confirmDisabled={blocked} rejectDisabled={loading || state === 'saving'}
      error={error} status={state === 'cancelled' ? 'Cancelado.' : state === 'exists' ? 'Esta tarjeta ya se había procesado.' : 'Documento guardado.'}
      link={url ? <a href={url} target="_blank" rel="noopener noreferrer">Abrir en Google Docs</a> : null}
      onConfirm={() => void confirm()} onReject={cancel} />
  );
}
