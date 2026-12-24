import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Cola de permisos pendientes: sobre el composer se muestra uno a la vez, en orden de llegada. */
export function createPermissionQueue() {
  let ids: string[] = [];
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(listener => listener());
  return {
    add(id: string) { if (!ids.includes(id)) { ids = [...ids, id]; emit(); } },
    remove(id: string) { if (ids.includes(id)) { ids = ids.filter(item => item !== id); emit(); } },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    head: () => ids[0] ?? null,
  };
}
export type PermissionQueue = ReturnType<typeof createPermissionQueue>;

/** Sin proveedor la tarjeta se dibuja completa dentro del mensaje. */
export const PermissionDock = createContext<{ queue: PermissionQueue; element: HTMLElement | null } | null>(null);
const NO_QUEUE = createPermissionQueue();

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
  link?: ReactNode;
  onConfirm: () => void;
  onReject: () => void;
};

export function PluginPermission(props: Props) {
  const dock = useContext(PermissionDock);
  const queue = dock?.queue ?? NO_QUEUE;
  const id = useId();
  const queued = !!dock && props.pending && props.ready;
  useEffect(() => {
    if (!queued) return;
    queue.add(id);
    return () => queue.remove(id);
  }, [queued, queue, id]);
  const head = useSyncExternalStore(queue.subscribe, queue.head, queue.head);
  const card = <Card {...props} docked={!!dock} />;
  if (!dock) return card;
  return (
    <>
      <div className="cal-card perm-line">
        <div className="cal-head"><img src={props.logo} width="18" height="18" alt="" />{props.heading}{props.subject ? ` · ${props.subject}` : ''}</div>
        <div role="status" className="cal-note">{!props.pending ? props.status : props.ready ? 'Esperando tu confirmación…' : 'Preparando…'}</div>
        {!props.pending && props.error && <div role="alert" className="cal-error">{props.error}</div>}
        {props.link}
      </div>
      {queued && head === id && dock.element && createPortal(card, dock.element)}
    </>
  );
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
  const { logo, ask, rows, pending, saving, error, status, link } = props;
  return (
    <div className={docked ? 'perm-card' : 'cal-card perm-card-inline'} {...(docked ? { role: 'region', 'aria-label': ask } : {})}>
      <div className="perm-head"><img src={logo} width="20" height="20" alt="" /><span>{ask}</span></div>
      <dl className="perm-rows">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {pending && error && <div role="alert" className="cal-error">{error}</div>}
      {pending
        ? <div className="perm-actions">
            <button type="button" className="perm-no" disabled={props.rejectDisabled} onClick={props.onReject}>Rechazar{docked && <kbd>Esc</kbd>}</button>
            <button type="button" className="perm-ok" disabled={props.confirmDisabled || sent} onClick={() => { setSent(true); props.onConfirm(); }}>{saving ? 'Guardando…' : 'Confirmar'}{docked && <kbd>Ctrl ⏎</kbd>}</button>
          </div>
        : <div role="status" className="cal-note">{status}</div>}
      {link}
    </div>
  );
}
