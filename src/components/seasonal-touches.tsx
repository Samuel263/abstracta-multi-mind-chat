import { useEffect, useRef, type RefObject } from 'react';

/** Aleatorio con semilla: la escarcha «congelada» es siempre la misma. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const TAU = Math.PI * 2;

/** Ajusta el canvas al tamaño pedido con nitidez en pantallas densas. */
function fit(canvas: HTMLCanvasElement, width: number, height: number) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

/** Vuelve a montar el dibujo cuando cambia el tamaño del contenedor o el tema. */
function useHostCanvas(ref: RefObject<HTMLCanvasElement | null>, mount: (canvas: HTMLCanvasElement, host: HTMLElement) => () => void) {
  useEffect(() => {
    const canvas = ref.current, host = canvas?.parentElement;
    if (!canvas || !host || typeof ResizeObserver === 'undefined') return;
    let stop = () => {}, size = '';
    const restart = (force = false) => {
      const next = `${host.offsetWidth}x${host.offsetHeight}`;
      if (!force && next === size) return;
      size = next; stop();
      stop = host.offsetWidth ? mount(canvas, host) : () => {};
    };
    const resize = new ResizeObserver(() => restart());
    resize.observe(host);
    const theme = new MutationObserver(() => restart(true));
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    restart();
    return () => { resize.disconnect(); theme.disconnect(); stop(); };
  }, [ref, mount]);
}

/* ───────────── Escarcha ───────────── */

/** Cristal de hielo: aguja quebrada con ramas a 60°, como en el hielo real. */
function crystal(ctx: CanvasRenderingContext2D, random: () => number, x: number, y: number, angle: number, length: number, width: number, depth: number) {
  const steps = Math.max(2, Math.round(length / 5));
  let px = x, py = y, heading = angle;
  for (let i = 1; i <= steps; i += 1) {
    heading += (random() - 0.5) * 0.22;
    const nx = px + Math.cos(heading) * (length / steps), ny = py + Math.sin(heading) * (length / steps);
    ctx.lineWidth = width * (1 - (i / steps) * 0.7);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
    if (depth > 0) {
      for (const side of [-1, 1]) {
        if (random() < 0.7) crystal(ctx, random, nx, ny, heading + side * (Math.PI / 3), length * (1 - i / (steps + 1)) * (0.25 + random() * 0.25), width * 0.6, depth - 1);
      }
    }
    px = nx; py = ny;
  }
}

/** Una placa de escarcha que crece desde la esquina (cx, cy) hacia dentro (dx, dy = ±1). */
function frostCorner(ctx: CanvasRenderingContext2D, seed: number, cx: number, cy: number, dx: number, dy: number, reach: number) {
  const random = seeded(seed);
  const haze = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach * 1.5);
  haze.addColorStop(0, 'rgba(255,255,255,.2)'); haze.addColorStop(0.45, 'rgba(255,255,255,.07)'); haze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = haze; ctx.fillRect(cx - reach * 1.5, cy - reach * 1.5, reach * 3, reach * 3);

  // Núcleo denso: muchas agujas cortas pegadas a los dos bordes.
  for (let i = 0; i < reach * 1.5; i += 1) {
    const along = random() ** 2.2 * reach * 1.25, horizontal = random() < 0.55;
    const x = cx + dx * (horizontal ? along : random() * 4), y = cy + dy * (horizontal ? random() * 4 : along * 0.75);
    const toward = Math.atan2(dy * (horizontal ? 1 : random()), dx * (horizontal ? random() : 1));
    const fade = 1 - along / (reach * 1.35);
    ctx.globalAlpha = 0.12 + fade * 0.4 * random();
    crystal(ctx, random, x, y, toward + (random() - 0.5) * 1.1, 3 + random() * reach * 0.3 * fade, 0.75, fade > 0.45 ? 2 : 1);
  }
  // Grano helado que se dispersa y desaparece.
  for (let i = 0; i < reach * 13; i += 1) {
    const distance = -Math.log(1 - random() * 0.97) * reach * 0.55, angle = random() * (Math.PI / 2);
    ctx.globalAlpha = Math.max(0, 1 - distance / (reach * 2)) * (0.15 + random() * 0.55);
    ctx.beginPath();
    ctx.arc(cx + dx * Math.cos(angle) * distance * 1.35, cy + dy * Math.sin(angle) * distance, 0.25 + random() ** 3 * 0.9, 0, TAU);
    ctx.fill();
  }
  // Plumas finas que bajan desde el borde horizontal.
  for (let along = 6; along < reach * 2.6; along += 4 + random() * 11) {
    ctx.globalAlpha = Math.max(0, 1 - along / (reach * 2.6)) * 0.55;
    crystal(ctx, random, cx + dx * along, cy, Math.atan2(dy, dx * (random() - 0.3) * 0.8), 4 + random() * 15, 0.7, 1);
  }
  ctx.globalAlpha = 1;
}

function paintFrost(canvas: HTMLCanvasElement, host: HTMLElement) {
  const width = host.offsetWidth - 2, height = host.offsetHeight - 2;
  const ctx = fit(canvas, width, height);
  if (!ctx) return () => {};
  const color = getComputedStyle(canvas).color;
  const radius = Math.min(height / 2, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0);
  const reach = Math.min(96, width * 0.2);
  ctx.beginPath(); ctx.roundRect(0, 0, width, height, radius); ctx.clip();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round';
  frostCorner(ctx, 41, width, 0, -1, 1, reach);
  frostCorner(ctx, 97, 0, height, 1, -1, reach * 0.66);
  // Borde escarchado: brilla en las esquinas heladas.
  for (const [x, y, size] of [[width, 0, reach * 2.4], [0, height, reach * 1.5]] as const) {
    const rim = ctx.createRadialGradient(x, y, 0, x, y, size);
    rim.addColorStop(0, color); rim.addColorStop(1, 'transparent');
    ctx.strokeStyle = rim; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.roundRect(0, 0, width, height, radius); ctx.stroke();
  }
  // El tinte blanco del halo toma el color de la escarcha (importa en el tema claro).
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color; ctx.fillRect(0, 0, width, height);
  return () => {};
}

export function ComposerFrost() {
  const ref = useRef<HTMLCanvasElement>(null);
  useHostCanvas(ref, paintFrost);
  return <canvas ref={ref} className="frost" aria-hidden="true" />;
}

/* ───────────── Nieve ───────────── */

const STEP = 3;
const SKY = 190;

/** Un copo que aterriza engorda el montón a su alrededor, sin pasar del máximo de cada columna. */
export function deposit(pile: number[], column: number, amount: number, limit: number[]) {
  for (let offset = -3; offset <= 3; offset += 1) {
    const i = column + offset;
    if (i < 0 || i >= pile.length) continue;
    pile[i] = Math.min(limit[i]!, pile[i]! + amount * (1 - Math.abs(offset) / 4));
  }
}

function snowfall(canvas: HTMLCanvasElement, host: HTMLElement) {
  const width = host.offsetWidth;
  const radius = Math.min(width / 2, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0);
  const height = SKY + radius + 4;
  const ctx = fit(canvas, width, height);
  if (!ctx) return () => {};
  const styles = getComputedStyle(canvas);
  const snow = styles.color, shade = styles.getPropertyValue('--snow-shade').trim() || snow;
  const random = seeded(7);
  const columns = Math.floor(width / STEP) + 1;
  /** Borde superior redondeado sobre el que se posa la nieve. */
  const edge = (x: number) => {
    const inside = Math.max(0, Math.min(x, width - x));
    return SKY + (inside >= radius ? 0 : radius - Math.sqrt(radius * radius - (radius - inside) ** 2));
  };
  const taper = (x: number) => Math.sqrt(Math.max(0, Math.min(1, (Math.min(x, width - x) - radius * 0.15) / radius)));
  const limit = Array.from({ length: columns }, (_, i) => taper(i * STEP) * (9 + 2.5 * Math.sin(i * 0.19) + 1.5 * Math.sin(i * 0.47)));
  const pile = limit.map(max => max * (0.4 + random() * 0.12));
  const spawn = (y: number) => ({ x: random() * width, y, r: 0.6 + random() ** 2 * 1.8, speed: 16 + random() * 26, phase: random() * TAU });
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const flakes = still ? [] : Array.from({ length: Math.round(width / 9) }, () => spawn(random() * SKY));

  function draw() {
    ctx!.clearRect(0, 0, width, height);
    ctx!.fillStyle = snow;
    for (const flake of flakes) {
      ctx!.globalAlpha = Math.min(1, flake.y / (SKY * 0.6)) * (0.35 + flake.r * 0.27);
      ctx!.beginPath(); ctx!.arc(flake.x, flake.y, flake.r, 0, TAU); ctx!.fill();
    }
    ctx!.globalAlpha = 1;
    const body = ctx!.createLinearGradient(0, SKY - 11, 0, SKY + 3);
    body.addColorStop(0, snow); body.addColorStop(1, shade);
    ctx!.fillStyle = body;
    ctx!.beginPath();
    ctx!.moveTo(0, edge(0));
    for (let i = 1; i < columns - 1; i += 1) {
      const x = i * STEP, next = (i + 1) * STEP;
      const y = edge(x) - pile[i]!;
      ctx!.quadraticCurveTo(x, y, (x + next) / 2, (y + edge(next) - pile[i + 1]!) / 2);
    }
    ctx!.lineTo(width, edge(width));
    for (let x = width; x >= 0; x -= STEP) ctx!.lineTo(x, edge(x) + 1.4 * taper(x));
    ctx!.closePath(); ctx!.fill();
  }

  let frame = 0, last = 0;
  function tick(now: number) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    flakes.forEach((flake, index) => {
      flake.y += flake.speed * dt;
      flake.x += Math.sin(now / 900 + flake.phase) * 9 * dt;
      const column = Math.round(flake.x / STEP);
      const inside = column >= 0 && column < columns && flake.x > radius * 0.15 && flake.x < width - radius * 0.15;
      if (inside && flake.y >= edge(flake.x) - pile[column]!) {
        deposit(pile, column, flake.r * 0.45, limit);
        flakes[index] = spawn(-4);
      } else if (flake.y > height) flakes[index] = spawn(-4);
    });
    // La nieve se asienta y se compacta despacio, así los copos nunca dejan de sumarse.
    for (let i = 1; i < columns - 1; i += 1) {
      pile[i] = pile[i]! + ((pile[i - 1]! + pile[i + 1]!) / 2 - pile[i]!) * Math.min(1, dt * 1.5);
      pile[i] = Math.max(limit[i]! * 0.4, pile[i]! - dt * 0.09);
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  draw();
  if (!still) frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

/** Va dentro del contenedor que recibe la nieve: los copos caen desde arriba y se acumulan en su borde. */
export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useHostCanvas(ref, snowfall);
  return <canvas ref={ref} className="snowfall" aria-hidden="true" />;
}
