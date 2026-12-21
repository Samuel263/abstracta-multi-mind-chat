import { useEffect, useRef, type RefObject } from 'react';
import { frostPixels } from '@/lib/frost';

/** Aleatorio con semilla: el montón inicial es siempre el mismo. */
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

function paintFrost(canvas: HTMLCanvasElement, host: HTMLElement) {
  const width = host.offsetWidth - 2, height = host.offsetHeight - 2;
  const ctx = fit(canvas, width, height);
  if (!ctx) return () => {};
  const { data, w, h } = frostPixels({
    width, height, scale: canvas.width / width,
    radius: parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0,
    light: document.documentElement.getAttribute('data-theme') === 'light',
  });
  ctx.putImageData(new ImageData(data, w, h), 0, 0);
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
