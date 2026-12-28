import { useEffect, useRef } from 'react';
import { createHomeLogo } from './logo-materials';
import svg from './panda-negro.svg?raw';

const PATH = / d="([^"]+)"/.exec(svg)![1]!;

/** Logo de hielo (Detalles de temporada). */
export function IceLogo() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    canvas.width = Math.round(84 * dpr);
    canvas.height = Math.round(73 * dpr);
    const logo = createHomeLogo(canvas, PATH);
    if (!logo) return;
    logo.show('ice');
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now() - 4200;
    let frame = 0;
    const loop = (now: number) => {
      // Oculto (dentro de un chat) no se dibuja.
      const visible = canvas.offsetParent !== null;
      if (visible) logo.render(still ? 4.2 : (now - start) / 1000);
      if (!still || !visible || !logo.current) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      logo.dispose();
    };
  }, []);
  return <canvas ref={ref} className="panda-mark" />;
}
