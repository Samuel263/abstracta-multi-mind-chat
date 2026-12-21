/**
 * Escarcha procedural con relieve. Se calcula un mapa de alturas (crecimiento irregular de hielo,
 * grano cristalino y borde helado) y se ilumina desde arriba a la izquierda para darle volumen.
 * Es pura y determinista: mismas medidas, misma escarcha.
 */
export interface FrostOptions { width: number; height: number; radius: number; scale: number; light: boolean }

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
function hash(x: number, y: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const top = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * u;
  const bottom = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * u;
  return top + (bottom - top) * v;
}
function fbm(x: number, y: number) {
  return noise(x, y) * 0.55 + noise(x * 2.13 + 17, y * 2.13 + 5) * 0.3 + noise(x * 4.41 + 3, y * 4.41 + 29) * 0.15;
}
/** Facetas: distancia entre las dos celdas más cercanas, que dibuja aristas irregulares de cristal. */
function facet(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let first = 9, second = 9;
  for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) {
    const cx = ix + i, cy = iy + j;
    const d = Math.hypot(cx + hash(cx, cy) - x, cy + hash(cy + 91, cx + 47) - y);
    if (d < first) { second = first; first = d; } else if (d < second) second = d;
  }
  return 1 - clamp((second - first) * 2.4);
}

export function frostPixels({ width, height, radius, scale, light }: FrostOptions): { data: Uint8ClampedArray<ArrayBuffer>; w: number; h: number } {
  const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
  const data = new Uint8ClampedArray(w * h * 4);
  const reach = Math.min(92, width * 0.22);
  // Arriba a la derecha (grande) y abajo a la izquierda (menor).
  const corners = [{ x: width, y: 0, dx: -1, dy: 1, size: reach, seed: 71 }, { x: 0, y: height, dx: 1, dy: -1, size: reach * 0.68, seed: 193 }];

  // 1. Agujas de hielo: recorridos curvos con ramas en ángulos y distancias al azar.
  const ice = new Float32Array(w * h);
  function stamp(x: number, y: number, r: number, value: number) {
    const cx = x * scale, cy = y * scale, rr = Math.max(0.7, r * scale);
    for (let j = Math.max(0, Math.floor(cy - rr)); j <= Math.min(h - 1, Math.ceil(cy + rr)); j += 1) {
      for (let i = Math.max(0, Math.floor(cx - rr)); i <= Math.min(w - 1, Math.ceil(cx + rr)); i += 1) {
        const q = 1 - ((i - cx) ** 2 + (j - cy) ** 2) / (rr * rr);
        if (q > 0) { const at = j * w + i; const v = value * Math.sqrt(q); if (v > ice[at]!) ice[at] = v; }
      }
    }
  }
  for (const corner of corners) {
    const random = seeded(corner.seed);
    const grow = (x: number, y: number, angle: number, length: number, thick: number, depth: number) => {
      let bend = (random() - 0.5) * 0.035;
      let next = 2 + random() * 5;
      for (let s = 0; s < length; s += 0.8) {
        const left = 1 - s / length;
        angle += bend + (random() - 0.5) * 0.09;
        if (random() < 0.04) bend = (random() - 0.5) * 0.05;
        x += Math.cos(angle) * 0.8; y += Math.sin(angle) * 0.8;
        stamp(x, y, thick * (0.35 + left * 0.65), 0.3 + left * 0.7);
        if (depth > 0 && s > next) {
          next = s + 1 + random() * 4.5;
          const side = random() < 0.5 ? -1 : 1;
          grow(x, y, angle + side * (0.45 + random() * 0.8), length * left * (0.1 + random() ** 1.5 * 0.5), thick * (0.45 + random() * 0.25), depth - 1);
        }
      }
    };
    for (let i = 0; i < corner.size * 0.85; i += 1) {
      const along = random() ** 1.9 * corner.size * 2.1, horizontal = random() < 0.68;
      const x = corner.x + corner.dx * (horizontal ? along : random() * 3);
      const y = corner.y + corner.dy * (horizontal ? random() * 3 : along * 0.5);
      const inward = horizontal ? Math.atan2(corner.dy, corner.dx * (random() - 0.35)) : Math.atan2(corner.dy * (random() - 0.35), corner.dx);
      const fade = clamp(1 - along / (corner.size * 2.3));
      grow(x, y, inward + (random() - 0.5) * 1.2, (5 + random() ** 2 * corner.size * 0.6) * (0.35 + fade * 0.65), 0.35 + random() * 0.55, 2);
    }
  }

  // 2. Altura: placa irregular + facetas + agujas + grano.
  const relief = new Float32Array(w * h), cover = new Float32Array(w * h);
  const r = Math.min(radius, height / 2);
  for (let j = 0; j < h; j += 1) {
    const y = (j + 0.5) / scale;
    for (let i = 0; i < w; i += 1) {
      const x = (i + 0.5) / scale, at = j * w + i;
      // Distancia al borde redondeado (positiva hacia dentro).
      const qx = Math.abs(x - width / 2) - (width / 2 - r), qy = Math.abs(y - height / 2) - (height / 2 - r);
      const inside = r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
      if (inside <= -0.5) continue;
      let near = 9;
      for (const c of corners) near = Math.min(near, Math.hypot((x - c.x) / (c.size * 1.9), (y - c.y) / c.size));
      if (near > 1.7 && ice[at] === 0) continue;
      const wx = x + (fbm(x / 19, y / 19) - 0.5) * 22, wy = y + (fbm(x / 19 + 40, y / 19 + 11) - 0.5) * 22;
      const ragged = near + (fbm(wx / 13, wy / 13) - 0.5) * 0.95;
      const plate = smooth(1.05, 0.05, ragged);
      const rime = Math.exp(-Math.max(0, inside) / (0.8 + fbm(x / 7, y / 7) ** 2 * 9)) * smooth(2, 0.3, near);
      const grain = noise(x * 1.35, y * 1.35);
      const needles = ice[at]! * smooth(1.55, 0.35, ragged);
      relief[at] = plate * (facet(wx / 5.5, wy / 5.5) * 0.3 + fbm(wx / 3.2, wy / 3.2) * 0.34 + grain * 0.16) + needles * 0.75 + rime * (0.25 + grain * 0.45);
      // Granos sueltos: como mucho uno por celda, redondo y en un punto al azar.
      const gx = Math.floor(x / 3.4), gy = Math.floor(y / 3.4);
      let speck = 0;
      if (hash(gx + 7, gy + 13) > 0.72) {
        const d = Math.hypot(x - (gx + 0.2 + hash(gx, gy) * 0.6) * 3.4, y - (gy + 0.2 + hash(gy, gx) * 0.6) * 3.4);
        speck = clamp(1 - d / (0.35 + hash(gx + 31, gy) ** 3 * 0.9)) * smooth(1.6, 0.4, near) * (0.35 + hash(gy + 5, gx) * 0.6);
      }
      relief[at]! += speck * 0.5;
      // Cuerpo más blanco y opaco donde el hielo se ha engrosado, junto a la esquina.
      const core = smooth(0.85, 0, ragged) ** 2;
      relief[at]! += core * fbm(wx / 6, wy / 6) * 0.45;
      cover[at] = clamp(Math.max(plate ** 1.3 * (0.2 + grain * 0.42), needles * 0.95, rime * (0.45 + grain * 0.6), core * (0.45 + grain * 0.5), speck)) * clamp(inside + 0.5);
    }
  }

  // 3. Luz: normales del relieve, sombra proyectada, brillo especular y destellos.
  const shadow = light ? [70, 108, 156] : [104, 126, 158];
  const lit = light ? [176, 204, 236] : [244, 249, 255];
  const bump = 3.4 * scale;
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const at = j * w + i;
    const here = relief[at]!;
    const nx = (relief[j * w + Math.max(0, i - 1)]! - relief[j * w + Math.min(w - 1, i + 1)]!) * bump * 0.5;
    const ny = (relief[Math.max(0, j - 1) * w + i]! - relief[Math.min(h - 1, j + 1) * w + i]!) * bump * 0.5;
    const len = Math.hypot(nx, ny, 1);
    const diffuse = clamp((nx * -0.55 + ny * -0.65 + 0.52) / len);
    const spec = clamp((nx * -0.32 + ny * -0.38 + 0.87) / len) ** 28;
    const cast = clamp(relief[Math.max(0, j - 2) * w + Math.max(0, i - 2)]! - here);
    const tone = clamp(0.12 + diffuse * 0.82 + here * 0.22 - cast * 0.6);
    const glint = hash(i + 311, j + 127) > 0.997 && cover[at]! > 0.25 ? 1 : 0;
    const shine = clamp(spec * here * 1.3 + glint);
    for (let k = 0; k < 3; k += 1) data[at * 4 + k] = shadow[k]! + (lit[k]! - shadow[k]!) * tone + (255 - lit[k]!) * shine;
    // Donde no hay hielo, la sombra del cristal vecino oscurece el fondo y lo despega.
    const drop = clamp(cast * 1.4) * (1 - cover[at]!) * (light ? 0.12 : 0.45);
    const alpha = clamp(cover[at]! * (0.5 + tone * 0.55) + shine * 0.5);
    // La esquina izquierda va más tenue y despeja el botón «+», para que siga legible.
    const px = i / scale, py = j / scale;
    const calm = px < width / 2 ? 0.8 * (0.35 + 0.65 * smooth(9, 24, Math.hypot(px - 20, py - (height - 25)))) : 1;
    if (drop > alpha) { data.set([4, 8, 16], at * 4); data[at * 4 + 3] = drop * calm * 255; } else data[at * 4 + 3] = alpha * calm * 255;
  }
  return { data, w, h };
}
