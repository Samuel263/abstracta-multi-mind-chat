import { useEffect, useRef, useState } from 'react';

/** Aleatorio con semilla: la nieve y la escarcha se ven igual en cada render. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const n = (value: number) => value.toFixed(1);

/** Ramas de escarcha que nacen en la esquina (0,0) y crecen hacia dentro. */
function frostPath(seed: number, reach: number): string {
  const random = seeded(seed);
  let d = '';
  function branch(x: number, y: number, angle: number, length: number, depth: number) {
    const x2 = x + Math.cos(angle) * length, y2 = y + Math.sin(angle) * length;
    d += `M${n(x)} ${n(y)}L${n(x2)} ${n(y2)}`;
    if (depth === 0) return;
    for (const at of [0.2, 0.4, 0.6, 0.8]) {
      const side = random() > 0.5 ? 1 : -1;
      branch(x + (x2 - x) * at, y + (y2 - y) * at, angle + side * (0.6 + random() * 0.4), length * (0.18 + random() * 0.18), depth - 1);
    }
  }
  for (let i = 0; i < 11; i += 1) branch(0, 0, (i / 10) * (Math.PI / 2), reach * (0.45 + random() * 0.55), 2);
  return d;
}
const FROST_LEFT = frostPath(11, 62);
const FROST_RIGHT = frostPath(29, 112);

export function ComposerFrost() {
  return (
    <div className="frost" aria-hidden="true">
      <svg className="frost-l" width="120" height="96" viewBox="0 0 120 96"><path transform="translate(0 96) scale(1 -1)" d={FROST_LEFT} /></svg>
      <svg className="frost-r" width="150" height="96" viewBox="0 0 150 96"><path transform="translate(150 96) scale(-1 -1)" d={FROST_RIGHT} /></svg>
    </div>
  );
}

/** Contorno de la nieve posada sobre un borde superior redondeado de ancho `width` y radio `radius`. */
export function snowPath(width: number, radius: number): string {
  const random = seeded(7);
  const r = Math.min(radius, width / 2);
  const edge = (x: number) => {
    const inside = Math.min(x, width - x);
    return inside >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - inside) ** 2));
  };
  const from = r * 0.18, to = width - from;
  const top: string[] = [], bottom: string[] = [];
  // Puntos más juntos en las esquinas para que la nieve siga la curva sin facetas.
  for (let x = from; ; x = Math.min(to, x + (x < r || x > width - r - 3 ? 3 : 9))) {
    const taper = Math.min(1, (x - from) / r, (to - x) / r);
    const depth = (3.2 + random() * 2.6) * Math.sqrt(Math.max(0, taper));
    top.push(`${n(x)} ${n(edge(x) - depth)}`);
    bottom.unshift(`${n(x)} ${n(edge(x) + 1.2)}`);
    if (x >= to) break;
  }
  return `M${top.join('L')}L${bottom.join('L')}Z`;
}

/** Va dentro del contenedor que recibe la nieve y toma su ancho y radio reales. */
export function SnowCap() {
  const ref = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState({ width: 778, radius: 24 });
  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    const measure = () => {
      const width = host.offsetWidth, radius = parseFloat(getComputedStyle(host).borderTopLeftRadius);
      if (width) setBox({ width, radius: radius || 0 });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);
  return (
    <svg ref={ref} className="snowcap" aria-hidden="true" width={box.width} height={box.radius + 12} viewBox={`0 -10 ${box.width} ${box.radius + 12}`}>
      <path d={snowPath(box.width, box.radius)} />
    </svg>
  );
}
