import { t } from '@/lib/i18n';
import { useEffect, useState, type ReactNode } from 'react';
import { PluginPermission } from './plugin-permission';
import { parseSlideAction } from '@/lib/google-slides';
import { cancelSlideCard, confirmSlideAction, loadSlideCard, loadSlideTitle } from '@/lib/google-apps.functions';

const saved = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function GoogleSlidesCard({ source, streaming = false, messageId }: { source: string; streaming?: boolean; messageId?: string | undefined }) {
  const action = parseSlideAction(source);
  const targetId = !streaming && action?.action === 'append' ? action.presentationId : undefined;
  const [target, setTarget] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'exists' | 'cancelled'>('idle');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const stored = !streaming && action && messageId && saved.test(messageId) ? messageId : undefined;
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const parsed = parseSlideAction(source);
    if (!stored || !parsed) return;
    let live = true;
    loadSlideCard({ data: { messageId: stored, action: parsed } })
      .then(card => { if (live && card.status) { setState(card.status); setUrl(card.url ?? ''); } })
      .catch(() => undefined)
      .finally(() => { if (live) setChecked(true); });
    return () => { live = false; };
  }, [stored, source]);
  useEffect(() => {
    if (!targetId) return;
    let live = true;
    loadSlideTitle({ data: { id: targetId } })
      .then(deck => { if (live) setTarget(deck.title); })
      .catch((failure: unknown) => { if (live) setError(failure instanceof Error ? failure.message : t('No se pudo leer la presentación.')); });
    return () => { live = false; };
  }, [targetId]);

  if (!action) return streaming ? null : <div className="cal-note">{t('La propuesta de presentación no es válida. Pídela de nuevo.')}</div>;

  async function confirm() {
    if (!action) return;
    setState('saving'); setError('');
    try {
      const result = await confirmSlideAction({ data: { action, ...(stored ? { messageId: stored } : {}) } });
      setState(result.status); setUrl(result.url ?? ''); setError(result.warning ?? '');
    } catch (failure) {
      setState('idle');
      setError(failure instanceof Error ? failure.message : t('No se pudo guardar la presentación.'));
    }
  }
  function cancel() {
    setState('cancelled');
    if (stored && action) void cancelSlideCard({ data: { messageId: stored, action } }).catch(() => undefined);
  }
  const appending = action.action === 'append';
  // Sin saber dónde se escribe no se puede confirmar.
  const loading = !!stored && !checked;
  const blocked = streaming || loading || state === 'saving' || (appending && !target);
  const pending = state === 'idle' || state === 'saving';
  const outline = action.slides.map((slide, index) => [`${index + 1}. ${slide.title}`, ...(slide.bullets ?? []).map(bullet => `• ${bullet}`)].join('\n')).join('\n');
  const rows: [string, ReactNode][] = [['Presentación', action.action === 'create' ? action.title : target || '…'], ['Contenido', outline]];
  return (
    <PluginPermission logo="/plugins/google-slides-2026.webp" ask={appending ? t('Abstract quiere agregar diapositivas') : t('Abstract quiere crear una presentación')}
      heading={appending ? t('Añadir a la presentación') : t('Nueva presentación')} subject={action.action === 'create' ? action.title : target} rows={rows}
      pending={pending} ready={!streaming && !loading} saving={state === 'saving'}
      confirmDisabled={blocked} rejectDisabled={loading || state === 'saving'}
      error={error} status={state === 'cancelled' ? t('Cancelado.') : state === 'exists' ? t('Esta tarjeta ya se había procesado.') : t('Presentación guardada.')}
      url={url || undefined}
      onConfirm={() => void confirm()} onReject={cancel} />
  );
}
