import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Cuántas filas de chat caben (dejando sitio para "Ver más") sin tener que desplazar la barra lateral.
 * Se mide como si las tarjetas estuvieran apiladas, así que abrirlas no recorta la lista.
 */
export function useChatFit(total: number, hasMore: boolean, fallback = 5) {
  const list = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(fallback);
  const measure = useRef(() => {});
  measure.current = () => {
    const box = list.current;
    const heading = box?.querySelector<HTMLElement>('[data-chats-heading]');
    if (!box || !heading || !box.clientHeight) return;
    const cards = box.parentElement?.querySelector<HTMLElement>('.sb-cards');
    const stacked = cards ? parseFloat(getComputedStyle(cards).getPropertyValue('--stacked')) || cards.offsetHeight : 0;
    const available = box.clientHeight + (cards ? cards.offsetHeight - stacked : 0) - heading.offsetTop - heading.offsetHeight;
    // El paso real entre filas incluye su margen (31 px de alto + 3 px).
    const [first, second] = box.querySelectorAll<HTMLElement>('.chats-item');
    const row = (first && second ? second.offsetTop - first.offsetTop : 0) || 34;
    const all = Math.floor(available / row);
    // Si no entran todos, una fila se reserva para "Ver más".
    setFit(Math.max(1, total <= all && !hasMore ? all : Math.floor((available - 31) / row)));
  };
  useLayoutEffect(() => { measure.current(); });
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !list.current) return;
    const observer = new ResizeObserver(() => measure.current());
    observer.observe(list.current);
    // Al terminar la carga cambian los márgenes de la lista sin cambiar su tamaño.
    const app = list.current.closest('.app');
    const classes = new MutationObserver(() => measure.current());
    if (app) classes.observe(app, { attributes: true, attributeFilter: ['class'] });
    void document.fonts?.ready.then(() => measure.current());
    return () => { observer.disconnect(); classes.disconnect(); };
  }, []);
  return { list, fit };
}
