/* Relleno de superficie (relajación multimalla) para el material de malla. Adaptado de Shaders.com (MIT). */
const shrink = (data, width, height) => {
  const w = Math.max(1, Math.floor(width / 2));
  const h = Math.max(1, Math.floor(height / 2));
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * 2 * width + x * 2;
      const r = Math.min(x * 2 + 1, width - 1) - x * 2;
      const d = (Math.min(y * 2 + 1, height - 1) - y * 2) * width;
      out[y * w + x] = (data[i] + data[i + r] + data[i + d] + data[i + d + r]) * 0.25;
    }
  }
  return { data: out, width: w, height: h };
};

const grow = (coarse, cw, ch, width, height) => {
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const fy = Math.min(Math.max((y + 0.5) / 2 - 0.5, 0), ch - 1);
    const y0 = Math.floor(fy);
    const y1 = Math.min(y0 + 1, ch - 1);
    for (let x = 0; x < width; x++) {
      const fx = Math.min(Math.max((x + 0.5) / 2 - 0.5, 0), cw - 1);
      const x0 = Math.floor(fx);
      const x1 = Math.min(x0 + 1, cw - 1);
      const a = coarse[y0 * cw + x0] * (1 - fx + x0) + coarse[y0 * cw + x1] * (fx - x0);
      const b = coarse[y1 * cw + x0] * (1 - fx + x0) + coarse[y1 * cw + x1] * (fx - x0);
      out[y * width + x] = a * (1 - fy + y0) + b * (fy - y0);
    }
  }
  return out;
};

const relaxLevel = (sdf, width, height, unit, length, start, sweeps) => {
  const pixels = Math.max(length * unit, 0.75);
  const screen = 1 / (pixels * pixels);
  const count = width * height;
  const inside = new Uint8Array(count);
  for (let i = 0; i < count; i++) inside[i] = sdf[i] < 0 ? 1 : 0;
  const weights = new Float32Array(count * 4);
  const diagonal = new Float32Array(count);
  const theta = (c, n) => Math.max(0.1, Math.min(1, sdf[c] / (sdf[c] - sdf[n])));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = y * width + x;
      if (!inside[c]) continue;
      const near = [x + 1 < width ? c + 1 : -1, x > 0 ? c - 1 : -1, y + 1 < height ? c + width : -1, y > 0 ? c - width : -1];
      const t = near.map(n => (n >= 0 && inside[n] ? 1 : n >= 0 ? theta(c, n) : 0.1));
      const kx = 2 / (t[0] + t[1]);
      const ky = 2 / (t[2] + t[3]);
      near.forEach((n, k) => {
        weights[c * 4 + k] = n >= 0 && inside[n] ? (k < 2 ? kx : ky) / t[k] : 0;
      });
      diagonal[c] = kx * (1 / t[0] + 1 / t[1]) + ky * (1 / t[2] + 1 / t[3]) + screen;
    }
  }
  const u = start || new Float32Array(count);
  for (let i = 0; i < count; i++) {
    if (!inside[i]) u[i] = 0;
    else if (!start) u[i] = 1 - Math.exp((sdf[i] * unit) / pixels);
  }
  for (let sweep = 0; sweep < sweeps; sweep++) {
    for (let parity = 0; parity < 2; parity++) {
      for (let y = 0; y < height; y++) {
        for (let x = (y + parity) & 1; x < width; x += 2) {
          const c = y * width + x;
          if (!inside[c]) continue;
          const w = c * 4;
          const sum =
            screen +
            weights[w] * (u[c + 1] || 0) +
            weights[w + 1] * (u[c - 1] || 0) +
            weights[w + 2] * (u[c + width] || 0) +
            weights[w + 3] * (u[c - width] || 0);
          u[c] += 1.6 * (sum / diagonal[c] - u[c]);
        }
      }
    }
  }
  return u;
};

export const inflate = (field, length) => {
  const { data, width, height } = field;
  const unit = Math.min(width, height) / 2;
  const levels = [{ data, width, height, unit }];
  while (Math.min(levels[levels.length - 1].width, levels[levels.length - 1].height) > 40) {
    const last = levels[levels.length - 1];
    levels.push({ ...shrink(last.data, last.width, last.height), unit: last.unit / 2 });
  }
  let u = null;
  for (let index = levels.length - 1; index >= 0; index--) {
    const level = levels[index];
    const coarser = levels[index + 1];
    const start = u && coarser ? grow(u, coarser.width, coarser.height, level.width, level.height) : null;
    const sweeps = index === levels.length - 1 ? 60 : index === 0 ? 14 : 10;
    u = relaxLevel(level.data, level.width, level.height, level.unit, length, start, sweeps);
  }
  const out = new Float32Array(width * height * 4);
  const inside = i => data[i] < 0;
  const theta = (c, n) => Math.max(0.08, Math.min(1, data[c] / (data[c] - data[n])));
  const slope = (c, plus, minus) => {
    const pIn = plus < 0 || inside(plus);
    const mIn = minus < 0 || inside(minus);
    const up = plus < 0 ? u[c] : pIn ? u[plus] : 0;
    const um = minus < 0 ? u[c] : mIn ? u[minus] : 0;
    if (pIn && mIn) return (up - um) / 2;
    const tp = pIn ? 1 : theta(c, plus);
    const tm = mIn ? 1 : theta(c, minus);
    return (tm * tm * up - tp * tp * um - (tm * tm - tp * tp) * u[c]) / (tm * tp * (tm + tp));
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = y * width + x;
      if (!inside(c)) continue;
      out[c * 4] = u[c];
      out[c * 4 + 1] = slope(c, x + 1 < width ? c + 1 : -1, x > 0 ? c - 1 : -1) * unit;
      out[c * 4 + 2] = slope(c, y + 1 < height ? c + width : -1, y > 0 ? c - width : -1) * unit;
      out[c * 4 + 3] = 1;
    }
  }
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let ring = 0; ring < 2; ring++) {
    const next = out.slice();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const c = (y * width + x) * 4;
        if (out[c + 3] > 0.25) continue;
        let sum = 0;
        let gx = 0;
        let gy = 0;
        let count = 0;
        for (const [dx, dy] of sides) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const k = (ny * width + nx) * 4;
          if (out[k + 3] < 0.25) continue;
          sum += out[k] - (out[k + 1] * dx + out[k + 2] * dy) / unit;
          gx += out[k + 1];
          gy += out[k + 2];
          count += 1;
        }
        if (!count) continue;
        next[c] = sum / count;
        next[c + 1] = gx / count;
        next[c + 2] = gy / count;
        next[c + 3] = 0.5;
      }
    }
    out.set(next);
  }
  const weights = [1, 2, 3, 4].map(k => Math.exp(-(k * k) / 2.88));
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const source = out.slice();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const c = (y * width + x) * 4;
        if (source[c + 3] < 0.25) continue;
        let total = 1;
        const sum = [source[c], source[c + 1], source[c + 2]];
        for (let k = 1; k <= 4; k++) {
          for (const sign of [1, -1]) {
            const nx = Math.min(width - 1, Math.max(0, x + dx * k * sign));
            const ny = Math.min(height - 1, Math.max(0, y + dy * k * sign));
            const n = (ny * width + nx) * 4;
            if (source[n + 3] < 0.25) continue;
            const w = weights[k - 1];
            sum[0] += w * source[n];
            sum[1] += w * source[n + 1];
            sum[2] += w * source[n + 2];
            total += w;
          }
        }
        out[c] = sum[0] / total;
        out[c + 1] = sum[1] / total;
        out[c + 2] = sum[2] / total;
      }
    }
  }
  return out;
};

