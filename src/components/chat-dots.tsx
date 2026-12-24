import { t } from '@/lib/i18n';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { AppTooltip } from './app-tooltip';

/** Primera línea legible de una respuesta, sin marcas de markdown, para identificar su punto. */
function preview(text: string) {
  const line = text.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/[#*_`>|[\]]/g, '').split('\n').map(part => part.trim()).find(Boolean) ?? '';
  return line.length > 64 ? `${line.slice(0, 63).trimEnd()}…` : line;
}

/** Un punto por respuesta de la IA (`[data-ai]` dentro de `box`): resalta la que se está leyendo y salta a ella. */
export function ChatDots({ box, replies }: { box: RefObject<HTMLDivElement | null>; replies: { id: string; text: string }[] }) {
  const [active, setActive] = useState(0);
  const rail = useRef<HTMLElement>(null);
  // La respuesta elegida con clic se mantiene aunque el final del chat no deje subirla hasta arriba.
  const pinned = useRef<number | null>(null);
  const count = replies.length;
  const measure = useCallback(() => {
    const scroller = box.current;
    if (!scroller) return;
    if (pinned.current !== null) { setActive(pinned.current); return; }
    const items = scroller.querySelectorAll<HTMLElement>('[data-ai]');
    if (!items.length) return;
    let current = 0;
    const atEnd = scroller.scrollHeight > scroller.clientHeight && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 40;
    if (atEnd) current = items.length - 1;
    else {
      const line = scroller.getBoundingClientRect().top + scroller.clientHeight * 0.4;
      items.forEach((item, index) => { if (item.getBoundingClientRect().top <= line) current = index; });
    }
    setActive(current);
  }, [box]);
  useEffect(() => {
    const scroller = box.current;
    if (!scroller) return;
    const release = () => { pinned.current = null; };
    const manual = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    manual.forEach(type => scroller.addEventListener(type, release, { passive: true }));
    scroller.addEventListener('scroll', measure, { passive: true });
    return () => {
      manual.forEach(type => scroller.removeEventListener(type, release));
      scroller.removeEventListener('scroll', measure);
    };
  }, [box, measure]);
  const first = replies[0]?.id;
  useEffect(() => { pinned.current = null; measure(); }, [count, first, measure]);
  // En chats largos la columna de puntos se desplaza sola para no perder de vista el activo.
  useEffect(() => {
    const list = rail.current, dot = list?.querySelector<HTMLElement>('[aria-current]');
    if (list && dot) list.scrollTop = dot.offsetTop - list.clientHeight / 2 + dot.offsetHeight / 2;
  }, [active, count]);
  function jump(index: number) {
    const scroller = box.current, item = scroller?.querySelectorAll<HTMLElement>('[data-ai]')[index];
    if (!scroller || !item) return;
    pinned.current = index;
    setActive(index);
    const top = scroller.scrollTop + item.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 24;
    scroller.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  if (count < 2) return null;
  return (<nav className="chat-dots" ref={rail} aria-label={t('Respuestas de la IA')}>
    {replies.map((reply, index) => <AppTooltip key={reply.id} content={preview(reply.text) || t(`Respuesta ${index + 1}`)} side="right" delay={150}>
      <button type="button" className="chat-dot" aria-label={t(`Ir a la respuesta ${index + 1}`)} aria-current={index === Math.min(active, count - 1) ? 'true' : undefined} onClick={() => jump(index)} />
    </AppTooltip>)}
  </nav>);
}
