import { MessageMarkdown } from './message-markdown';

/** Pensamientos del modelo, plegables. Abiertos mientras todavía no hay respuesta. */
export function Thoughts({ text, live = false }: { text: string; live?: boolean }) {
  if (!text) return null;
  return (
    <details className="thoughts" {...(live ? { open: true } : {})}>
      <summary>{live ? 'Pensando…' : 'Pensamientos'}</summary>
      <MessageMarkdown text={text} />
    </details>
  );
}
