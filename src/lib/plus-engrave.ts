/**
 * Hueco biselado alrededor de "PLUS". A partir de la distancia a las letras se construye un relieve
 * y se ilumina píxel a píxel (luz desde arriba a la izquierda, igual que el grano).
 * La geometría del texto es la de MetallicPaint: 320 px, 12 % de margen, ajustado y centrado.
 */
const SAMPLES = 4; // sobremuestreo para que el canto quede suave

/** Distancia euclídea al cuadrado en una dimensión (Felzenszwalb y Huttenlocher). */
function transform1d(f: Float64Array, n: number, out: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = 0;
    for (;;) {
      const p = v[k]!;
      s = (f[q]! + q * q - (f[p]! + p * p)) / (2 * q - 2 * p);
      if (s > z[k]!) break;
      k--;
    }
    v[++k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1]! < q) k++;
    const p = v[k]!;
    out[q] = (q - p) * (q - p) + f[p]!;
  }
}

/** Distancia (en muestras) de cada punto al interior de las letras. */
export function distanceField(inside: (i: number) => boolean, width: number, height: number) {
  const grid = new Float64Array(width * height);
  for (let i = 0; i < grid.length; i++) grid[i] = inside(i) ? 0 : 1e10;
  const n = Math.max(width, height);
  const f = new Float64Array(n), d = new Float64Array(n), z = new Float64Array(n + 1), v = new Int32Array(n);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) f[y] = grid[y * width + x]!;
    transform1d(f, height, d, v, z);
    for (let y = 0; y < height; y++) grid[y * width + x] = d[y]!;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) f[x] = grid[y * width + x]!;
    transform1d(f, width, d, v, z);
    for (let x = 0; x < width; x++) grid[y * width + x] = Math.sqrt(d[x]!);
  }
  return grid;
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Colorea el hueco. `unit` = muestras por píxel CSS. */
export function shadeRecess(distance: Float64Array, width: number, height: number, unit: number) {
  const floor = 0.45 * unit; // fondo plano pegado a la letra
  const wall = floor + 1.25 * unit; // pared inclinada
  const lip = wall + 0.55 * unit; // canto redondeado
  const depth = 2.2 * unit;
  const relief = new Float32Array(width * height);
  for (let i = 0; i < relief.length; i++) {
    const d = distance[i]!;
    relief[i] = depth * (smooth(floor, wall, d) - 1) + 0.28 * unit * Math.sin(Math.PI * smooth(wall - 0.35 * unit, lip, d));
  }

  const out = new Uint8ClampedArray(width * height * 4);
  const reach = Math.max(1, Math.round(unit * 0.3));
  for (let y = reach; y < height - reach; y++) {
    for (let x = reach; x < width - reach; x++) {
      const i = y * width + x;
      const d = distance[i]!;
      if (d >= lip + unit) continue;
      const dx = (relief[i + reach]! - relief[i - reach]!) / (2 * reach);
      const dy = (relief[i + reach * width]! - relief[i - reach * width]!) / (2 * reach);
      const length = Math.hypot(dx, dy, 1);
      // Normal (-dx, -dy, 1) contra la luz (-0.45, -0.65, 0.61).
      const facing = Math.max(0, (dx * 0.45 + dy * 0.65 + 0.61) / length);
      const shine = Math.max(0, (dx * 0.25 + dy * 0.36 + 0.9) / length) ** 24;
      const slope = 1 - 1 / length;
      const occlusion = 0.25 + 0.75 * smooth(0, wall, d);
      const light = (facing ** 2 * 100 + shine * 255 * smooth(0.02, 0.3, slope)) * occlusion;
      const bounce = (1 - smooth(floor, wall, d)) * 16; // reflejo dorado de las letras en el fondo
      const o = i * 4;
      out[o] = light + bounce;
      out[o + 1] = light * 0.95 + bounce * 0.72;
      out[o + 2] = light * 0.9 + bounce * 0.3;
      // Opaco dentro del hueco; fuera, una sombra de contacto que se funde con el grano.
      out[o + 3] = 255 * (d <= lip ? 1 : 0.6 * (1 - smooth(lip, lip + unit, d)));
    }
  }
  return out;
}

export function drawEngraving(context: CanvasRenderingContext2D, width: number, height: number, ratio: number) {
  const w = width * SAMPLES, h = height * SAMPLES;
  const buffer = document.createElement('canvas');
  buffer.width = w;
  buffer.height = h;
  const paint = buffer.getContext('2d', { willReadFrequently: true });
  if (!paint) return;

  const size = 320;
  paint.font = `800 ${size}px Unbounded, sans-serif`;
  const metrics = paint.measureText('PLUS');
  const ascent = metrics.actualBoundingBoxAscent || size * 0.8;
  const descent = metrics.actualBoundingBoxDescent || size * 0.2;
  const left = metrics.actualBoundingBoxLeft || 0;
  const right = metrics.actualBoundingBoxRight || metrics.width;
  const pad = size * 0.12;
  const sourceWidth = Math.ceil(left + right + pad * 2);
  const sourceHeight = Math.ceil(ascent + descent + pad * 2);
  const fit = Math.min(w / sourceWidth, h / sourceHeight);
  paint.translate((w - sourceWidth * fit) / 2, (h - sourceHeight * fit) / 2);
  paint.scale(fit, fit);
  paint.textBaseline = 'alphabetic';
  paint.fillText('PLUS', pad + left, pad + ascent);

  const mask = paint.getImageData(0, 0, w, h).data;
  const distance = distanceField(i => mask[i * 4 + 3]! > 127, w, h);
  paint.setTransform(1, 0, 0, 1, 0, 0);
  paint.putImageData(new ImageData(shadeRecess(distance, w, h, ratio * SAMPLES), w, h), 0, 0);
  context.clearRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(buffer, 0, 0, width, height);
}
