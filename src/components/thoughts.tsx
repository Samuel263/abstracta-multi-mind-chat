import { ChevronDown } from 'lucide-react';
import { MessageMarkdown } from './message-markdown';

interface Props { text: string; live?: boolean; seconds?: number | undefined }

/** Pensamientos del modelo, plegados tras una línea con el tiempo que pensó. */
export function Thoughts({ text, live = false, seconds }: Props) {
  if (!text) return null;
  const label = live ? 'Pensando…' : seconds ? `Pensó durante ${seconds} ${seconds === 1 ? 'segundo' : 'segundos'}` : 'Pensamientos';
  return (
    <details className="thoughts">
      <summary><span>{label}</span><ChevronDown size={16} aria-hidden="true" /></summary>
      <MessageMarkdown text={text} />
    </details>
  );
}
