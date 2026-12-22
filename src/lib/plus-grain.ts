/**
 * Grano de plástico de la tarjeta PLUS, calculado píxel a píxel a la resolución real del dispositivo.
 * El relieve nunca baja de un tamaño mínimo en píxeles físicos, así que al alejar el zoom
 * no se promedia ni se vuelve borroso.
 */
function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function noise(x: number, y: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const top = hash(xi, yi, seed) * (1 - u) + hash(xi + 1, yi, seed) * u;
  const bottom = hash(xi, yi + 1, seed) * (1 - u) + hash(xi + 1, yi + 1, seed) * u;
  return top * (1 - v) + bottom * v;
}

export function plusGrain(width: number, height: number, ratio: number): Uint8ClampedArray<ArrayBuffer> {
  const pebble = Math.max(1.6 * ratio - 0.3, 1.25); // px físicos: más granos cuanto más lejos se ve
  const fine = Math.max(pebble / 2, 1);
  const relief = new Float32Array((width + 2) * (height + 2));
  for (let y = 0; y < height + 2; y++) {
    for (let x = 0; x < width + 2; x++) {
      const a = noise(x / pebble, y / pebble, 11);
      const b = noise(x / fine + 31.7, y / fine + 17.3, 23);
      relief[y * (width + 2) + x] = a * 0.52 + b * 0.48;
    }
  }

  const out = new Uint8ClampedArray(width * height * 4);
  const depth = Math.max(pebble * 1.3, 2.3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y + 1) * (width + 2) + x + 1;
      const dx = (relief[i + 1]! - relief[i - 1]!) * 0.5 * depth;
      const dy = (relief[i + width + 2]! - relief[i - width - 2]!) * 0.5 * depth;
      const length = Math.hypot(dx, dy, 1);
      // Luz principal desde arriba a la izquierda y un reflejo dorado desde la derecha.
      const white = Math.max(0, (dx * 0.28 + dy * 0.52 + 0.81) / length) ** 14;
      const gold = Math.max(0, (-dx * 0.55 + dy * 0.24 + 0.8) / length) ** 16;
      const fade = 0.55 + 0.45 * (x / width); // más calmado bajo el texto
      const light = white * 48 * fade;
      const warm = gold * 18 * (x / width) ** 2;
      const o = (y * width + x) * 4;
      out[o] = light + warm;
      out[o + 1] = light + warm * 0.8;
      out[o + 2] = light * 1.05 + warm * 0.42;
      out[o + 3] = 255;
    }
  }
  return out;
}
