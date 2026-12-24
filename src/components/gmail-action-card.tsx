import { t } from '@/lib/i18n';
import { useEffect, useState } from 'react';
import { PluginPermission } from './plugin-permission';
import { parseEmailAction } from '@/lib/gmail-action';
import { cancelEmailCard, confirmEmailAction, loadEmailCard } from '@/lib/gmail.functions';

const DONE = { sent: 'Correo enviado.', drafted: 'Borrador guardado en Gmail.', exists: 'Esta tarjeta ya se había procesado.', cancelled: 'Cancelado.' };
const saved = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function GmailActionCard({ source, streaming = false, messageId }: { source: string; streaming?: boolean; messageId?: string | undefined }) {
  const action = parseEmailAction(source);
  const [state, setState] = useState<'idle' | 'saving' | keyof typeof DONE>('idle');
  const [error, setError] = useState('');
  const stored = !streaming && action && messageId && saved.test(messageId) ? messageId : undefined;
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const parsed = parseEmailAction(source);
    if (!stored || !parsed) return;
    let live = true;
    loadEmailCard({ data: { messageId: stored, action: parsed } })
      .then(({ status }) => { if (live && status) setState(status); })
      .catch(() => undefined)
      .finally(() => { if (live) setChecked(true); });
    return () => { live = false; };
  }, [stored, source]);

  if (!action) return streaming ? null : <div className="cal-note">{t('La propuesta de correo no es válida. Pídela de nuevo.')}</div>;

  async function confirm() {
    if (!action) return;
    setState('saving'); setError('');
    try {
      const result = await confirmEmailAction({ data: { action, mode: 'send', ...(stored ? { messageId: stored } : {}) } });
      setState(result.status);
    } catch (failure) {
      setState('idle');
      setError(failure instanceof Error ? failure.message : t('No se pudo completar la acción.'));
    }
  }
  function cancel() {
    setState('cancelled');
    if (stored && action) void cancelEmailCard({ data: { messageId: stored, action } }).catch(() => undefined);
  }
  const loading = !!stored && !checked;
  const pending = state === 'idle' || state === 'saving';
  const rows: [string, string][] = [['Para', action.to.join(', ')]];
  if (action.cc?.length) rows.push(['CC', action.cc.join(', ')]);
  rows.push(['Asunto', action.subject], ['Mensaje', action.body]);
  return (
    <PluginPermission logo="/plugins/gmail.svg" ask={action.replyTo ? t('Abstract quiere responder un correo') : t('Abstract quiere enviar un correo')}
      heading={action.replyTo ? t('Responder correo') : t('Nuevo correo')} subject={action.subject} rows={rows}
      pending={pending} ready={!streaming && !loading} saving={state === 'saving'}
      confirmDisabled={streaming || loading || state === 'saving'} rejectDisabled={streaming || loading || state === 'saving'}
      error={error} status={state === 'idle' || state === 'saving' ? '' : DONE[state]} onConfirm={() => void confirm()} onReject={cancel} />
  );
}
