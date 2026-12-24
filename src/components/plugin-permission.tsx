import { t } from '@/lib/i18n';
import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ActionOutcome } from '@/lib/plugin-actions';

/** Permisos pendientes (se muestra uno a la vez) y las respuestas que ya dio el usuario. */
export function createPermissionQueue() {
  let ids: string[] = [];
  let answered: { messageId: string; outcomes: ActionOutcome[] } | null = null;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(listener => listener());
  const queue = {
    /** Se llama cuando ya no queda nada por responder. */
    onDone: undefined as ((messageId: string, outcomes: ActionOutcome[]) => void) | undefined,
    add(id: string) { if (!ids.includes(id)) { ids = [...ids, id]; emit(); } },
    remove(id: string) { if (ids.includes(id)) { ids = ids.filter(item => item !== id); emit(); } },
    resolve(messageId: string, outcome: ActionOutcome) {
      if (answered?.messageId !== messageId) answered = { messageId, outcomes: [] };
      answered.outcomes.push(outcome);
      if (ids.length) return;
      const { outcomes } = answered;
      answered = null;
      queue.onDone?.(messageId, outcomes);
    },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    head: () => ids[0] ?? null,
  };
  return queue;
}
export type PermissionQueue = ReturnType<typeof createPermissionQueue>;

/** Sin proveedor la tarjeta se dibuja completa dentro del mensaje. */
export const PermissionDock = createContext<{ queue: PermissionQueue; element: HTMLElement | null } | null>(null);
const NO_QUEUE = createPermissionQueue();
/** El mensaje que contiene la acción; `awaiting`: la IA está esperando la respuesta para terminarlo. */
export const PluginMessage = createContext<{ id: string; awaiting: boolean } | null>(null);

type Props = {
  logo: string;
  /** Qué se pide: "Abstract quiere …". */
  ask: string;
  /** Nombre corto de la acción y de su objetivo, para la línea que queda en el mensaje. */
  heading: string;
  subject?: string | undefined;
  rows: [string, ReactNode][];
  /** Falta la decisión del usuario. */
  pending: boolean;
  /** Ya se sabe que la tarjeta guardada sigue sin resolver y la respuesta terminó de llegar. */
  ready: boolean;
  saving: boolean;
  confirmDisabled: boolean;
  rejectDisabled: boolean;
  error?: string;
  status?: string;
  url?: string | undefined;
  onConfirm: () => void;
  onReject: () => void;
};

export function PluginPermission(props: Props) {
  const dock = useContext(PermissionDock);
  const message = useContext(PluginMessage);
  const queue = dock?.queue ?? NO_QUEUE;
  const id = useId();
  const queued = !!dock && props.pending && !!message?.awaiting;
  useEffect(() => {
    if (!queued) return;
    queue.add(id);
    return () => queue.remove(id);
  }, [queued, queue, id]);
  const head = useSyncExternalStore(queue.subscribe, queue.head, queue.head);
  // Solo cuenta lo que se decide ahora, no lo que ya venía guardado.
  const decision = useRef<'confirm' | 'reject' | null>(null);
  useEffect(() => {
    if (props.pending || !decision.current || !message) return;
    const rejected = decision.current === 'reject';
    decision.current = null;
    queue.resolve(message.id, { title: `${props.heading}${props.subject ? ` «${props.subject}»` : ''}`, rejected, status: [props.status, props.error].filter(Boolean).join(' '), url: props.url });
  }, [props.pending]); // eslint-disable-line react-hooks/exhaustive-deps
  // Sin proveedor (fuera del chat) la tarjeta va donde se escribe.
  if (!dock) return <Card {...props} docked={false} />;
  // En el chat no queda tarjeta: solo aparece sobre el composer mientras falta la respuesta.
  if (!queued || !props.ready || head !== id || !dock.element) return null;
  return createPortal(<Card {...props} docked onConfirm={() => { decision.current = 'confirm'; props.onConfirm(); }} onReject={() => { decision.current = 'reject'; props.onReject(); }} />, dock.element);
}

/** Mientras hay un menú o diálogo abierto, las teclas son suyas. */
const busy = () => !!document.querySelector('[role="dialog"],[role="alertdialog"],[role="menu"]:not(.mm),[role="listbox"],.mmw.open'); // .mm vive siempre en la página

function Card({ docked, ...props }: Props & { docked: boolean }) {
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    if (!docked) return;
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || busy()) return;
      // Con texto a medio escribir, Ctrl+Enter es para enviarlo, no para confirmar.
      const target = event.target as HTMLInputElement | null;
      if (target && /^(INPUT|TEXTAREA)$/.test(target.tagName) && target.value.trim()) return;
      const { confirmDisabled, rejectDisabled, onConfirm, onReject } = latest.current;
      if (event.key === 'Escape' && !rejectDisabled) { event.preventDefault(); onReject(); }
      else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !confirmDisabled) { event.preventDefault(); onConfirm(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docked]);
  // Evita que un doble clic confirme dos veces antes de que el estado cambie.
  const [sent, setSent] = useState(false);
  useEffect(() => { if (!props.saving) setSent(false); }, [props.saving]);
  const { logo, ask, rows, pending, saving, error, status, url } = props;
  return (
    <div className={docked ? 'perm-card' : 'cal-card perm-card-inline'} {...(docked ? { role: 'region', 'aria-label': ask } : {})}>
      <div className="perm-head"><img src={logo} width="20" height="20" alt="" /><span>{ask}</span></div>
      <dl className="perm-rows">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {pending && error && <div role="alert" className="cal-error">{t(error)}</div>}
      {pending
        ? <div className="perm-actions">
            <button type="button" className="perm-no" disabled={props.rejectDisabled} onClick={props.onReject}>{t("Rechazar")}{docked && <kbd>Esc</kbd>}</button>
            <button type="button" className="perm-ok" disabled={props.confirmDisabled || sent} onClick={() => { setSent(true); props.onConfirm(); }}>{saving ? t('Guardando…') : t('Confirmar')}{docked && <kbd>Ctrl ⏎</kbd>}</button>
          </div>
        : <div role="status" className="cal-note">{status}</div>}
      {url && <a href={url} target="_blank" rel="noopener noreferrer">{t("Abrir en Google")}</a>}
    </div>
  );
}
