import { useEffect, useState } from 'react';
import { parseEmailAction, type EmailMode } from '@/lib/gmail-action';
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

  if (!action) return <div className="cal-card cal-note">{streaming ? 'Preparando correo…' : 'La propuesta de correo no es válida. Pídela de nuevo.'}</div>;

  async function confirm(mode: EmailMode) {
    if (!action) return;
    setState('saving'); setError('');
    try {
      const result = await confirmEmailAction({ data: { action, mode, ...(stored ? { messageId: stored } : {}) } });
      setState(result.status);
    } catch (failure) {
      setState('idle');
      setError(failure instanceof Error ? failure.message : 'No se pudo completar la acción.');
    }
  }
  function cancel() {
    setState('cancelled');
    if (stored && action) void cancelEmailCard({ data: { messageId: stored, action } }).catch(() => undefined);
  }
  const blocked = streaming || (!!stored && !checked) || state === 'saving';
  return (
    <div className="cal-card">
      <div className="cal-head"><img src="/plugins/gmail.svg" width="18" height="18" alt="" />{action.replyTo ? 'Responder correo' : 'Nuevo correo'}</div>
      <div className="cal-note">Para: {action.to.join(', ')}</div>
      {!!action.cc?.length && <div className="cal-note">CC: {action.cc.join(', ')}</div>}
      <div className="cal-title">{action.subject}</div>
      <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{action.body}</div>
      {error && <div role="alert" className="cal-error">{error}</div>}
      {state === 'idle' || state === 'saving'
        ? <div className="cal-actions">
            <button type="button" className="cal-ok" disabled={blocked} onClick={() => void confirm('send')}>Enviar</button>
            <button type="button" disabled={blocked} onClick={() => void confirm('draft')}>Guardar borrador</button>
            <button type="button" disabled={blocked} onClick={cancel}>Cancelar</button>
          </div>
        : <div role="status" className="cal-note">{DONE[state]}</div>}
    </div>
  );
}
