import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Cuántas filas de chat caben (dejando sitio para "Ver más") sin tener que desplazar la barra lateral.
 * Se mide como si las tarjetas estuvieran apiladas, así que abrirlas no recorta la lista.
 */
export function useChatFit(total: number, hasMore: boolean, fallback = 5) {
  const list = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(fallback);
  // Píxeles que sobran al no caber otra fila: se reparten entre las filas para que "Ver más" quede junto a las tarjetas.
  const [spread, setSpread] = useState(0);
  const applied = useRef(0);
  applied.current = spread;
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
    const row = (first && second ? Math.round(second.offsetTop - first.offsetTop - applied.current) : 0) || 34;
    const all = Math.floor(available / row);
    // Si no entran todos, una fila se reserva para "Ver más".
    const truncated = total > all || hasMore;
    const next = Math.max(1, truncated ? Math.floor((available - 31) / row) : all);
    setFit(next);
    setSpread(truncated ? Math.max(0, Math.floor(((available - 31 - next * row) / next) * 10) / 10) : 0);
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
  return { list, fit, spread };
}
