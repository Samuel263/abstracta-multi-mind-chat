import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { modelStore } from '@/lib/model-store';
import { settingsStore } from '@/lib/settings-store';
import '@fontsource/unbounded/latin-900.css'; // respaldo sin WebGL2

const icon = { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

let webgl2: boolean | undefined;
function hasWebgl2(): boolean {
  if (webgl2 === undefined) {
    try { webgl2 = typeof WebGL2RenderingContext !== 'undefined' && !!document.createElement('canvas').getContext('webgl2'); }
    catch { webgl2 = false; }
  }
  return webgl2;
}

/** Letras 3D de oro con brillo en movimiento. */
function Plus3D() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let alive = true, frame = 0;
    let dispose = () => {};
    // three.js se carga aparte para no pesar en el arranque.
    void import('@/lib/plus-3d').then(({ createPlus3D, WAVE_EVERY_MS, WAVE_SECONDS }) => {
      if (!alive) return;
      const word = createPlus3D(canvas, 100, 46);
      dispose = word.dispose;
      word.render(0);
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const begin = performance.now();
      let last = 0;
      // El oro brilla siempre (a ~30 fps); la ola entra cada cierto tiempo.
      const step = (now: number) => {
        frame = requestAnimationFrame(step);
        if (now - last < 32) return;
        last = now;
        const clock = (now - begin) / 1000;
        const cycle = (clock + WAVE_EVERY_MS / 1000 - 1.2) % (WAVE_EVERY_MS / 1000 + WAVE_SECONDS);
        const seconds = clock < 1.2 ? 0 : Math.max(0, cycle - WAVE_EVERY_MS / 1000);
        word.render(seconds, clock);
      };
      frame = requestAnimationFrame(step);
    }).catch(() => undefined);
    return () => { alive = false; cancelAnimationFrame(frame); dispose(); };
  }, []);
  return <canvas ref={ref} className="sb-plus-3d" role="img" aria-label="omega" />;
}

/** "omega" en 3D; sin WebGL2 se muestra como texto dorado. */
function PlusMark() {
  return <span className="sb-plus">{hasWebgl2() ? <Plus3D /> : <b>omega</b>}</span>;
}

async function share(): Promise<string> {
  const url = window.location.origin;
  try {
    if (navigator.share) { await navigator.share({ title: 'Abstract', url }); return ''; }
    await navigator.clipboard.writeText(url);
    return 'Enlace copiado';
  } catch (failure) {
    return failure instanceof Error && failure.name === 'AbortError' ? '' : 'No se pudo compartir';
  }
}

/** Tarjetas apiladas sobre el perfil: se abren al pasar el cursor (o tocar) y se vuelven a apilar al salir. */
export function SidebarCards({ onAction }: { onAction?: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const swallow = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [status, setStatus] = useState('');
  const open = hovered || focused;

  // En pantallas táctiles no hay "salir con el cursor": tocar fuera cierra la pila.
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) { setHovered(false); setFocused(false); }
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const cards: { id: string; title: ReactNode; text: string; icon: ReactNode; run: () => void }[] = [
    { id: 'plus', title: <><span className="sb-eyebrow">Desbloquea el </span><span className="sb-lead">máximo potencial</span></>, text: '', icon: <PlusMark />, run: () => { modelStore.openAdd(); onAction?.(); } },
    { id: 'look', title: 'Personaliza Abstract', text: 'Tema, fuente y tamaño', icon: <svg {...icon}><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>, run: () => { settingsStore.openPanel('appearance'); onAction?.(); } },
    { id: 'share', title: 'Compartir Abstract', text: status || 'Invita a alguien a probarlo', icon: <svg {...icon}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 16v5M16.5 18.5h5" /></svg>, run: () => { void share().then(setStatus); } },
  ];

  function click(event: MouseEvent) {
    // El primer toque solo abre la pila; no ejecuta la tarjeta que está al frente.
    if (swallow.current) { swallow.current = false; event.preventDefault(); event.stopPropagation(); setHovered(true); }
  }

  return (
    <div ref={root} className={`sb-cards${open ? ' open' : ''}`} style={{ '--n': cards.length } as CSSProperties}
      onPointerEnter={event => { if (event.pointerType !== 'touch') setHovered(true); }}
      onPointerLeave={event => { if (event.pointerType !== 'touch') { setHovered(false); setFocused(false); setStatus(''); } }}
      onPointerDown={event => { swallow.current = event.pointerType === 'touch' && !open; }}
      onClickCapture={click}
      onFocus={event => { let keyboard = false; try { keyboard = event.target.matches(':focus-visible'); } catch { /* Navegador sin :focus-visible. */ } if (keyboard) setFocused(true); }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      {cards.map((card, index) => (
        <button key={card.id} type="button" className={`sb-card sb-card-${card.id}`} style={{ '--i': index } as CSSProperties} onClick={card.run}>
          <span className="sb-card-txt"><strong>{card.title}</strong>{card.text && <small aria-live="polite">{card.text}</small>}</span>
          {card.id === 'plus' ? card.icon : <span className="sb-card-ic">{card.icon}</span>}
        </button>
      ))}
    </div>
  );
}
