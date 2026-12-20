/**
 * Material del logo central: un shader WebGL2 que rellena la silueta del logo con un
 * degradado fluido animado. Adaptado del componente BiteMark, que a su vez adapta el
 * material de Paper Shaders (Apache License 2.0, https://github.com/paper-design/shaders).
 *
 * La silueta se convierte en un campo de distancias con signo (se calcula una vez en CPU)
 * y el fragment shader lo usa para dar el volumen y el movimiento del degradado.
 */

const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
#define PI 3.14159265359
#define TAU 6.28318530718
#define MATERIAL_OUTSIDE true
#define MATERIAL_REACH 0.3200
uniform sampler2D uField;
uniform sampler2D uSurf;
uniform vec2 uFieldScale;
uniform vec2 uResolution;
uniform float uTime;
uniform vec4 uMatP[8];
uniform vec4 uMatC[16];
uniform vec4 uSurface;
out vec4 outColor;
#define C_colors(k) uMatC[0 + (k)]
#define N_colors uMatP[0].x
#define C_inner uMatC[6]
#define P_innerGlow uMatP[0].y
#define P_outerGlow uMatP[0].z
#define P_innerDistortion uMatP[0].w
#define P_outerDistortion uMatP[1].x
#define P_offset uMatP[1].y
#define P_angle uMatP[1].z
#define P_size uMatP[1].w
#define P_speed uMatP[2].x

struct Surface {
  vec2 p;
  vec2 uv;
  vec2 frag;
  vec2 res;
  float unit;
  float px;
  float d;
  float aa;
  float cov;
  vec2 n;
  float slope;
  float time;
};

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

float smin(float a, float b, float k) {
  if (k <= 0.0) return min(a, b);
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float smax(float a, float b, float k) {
  return -smin(-a, -b, k);
}

vec4 over(vec4 base, vec4 top) {
  return top + base * (1.0 - top.a);
}

vec3 toLinear(vec3 c) {
  return pow(c, vec3(2.2));
}

vec3 toDisplay(vec3 c) {
  return pow(max(c, 0.0), vec3(1.0 / 2.2));
}

float shapeAt(vec2 q) {
  return texture(uField, q * uFieldScale + 0.5).r;
}

vec4 backdropAt(vec2 q) {
  return vec4(0.0);
}

float surfaceRim(Surface s, float width) {
  return clamp(1.0 + s.d / max(width, 1e-4), 0.0, 1.0);
}

vec3 domeNormal(Surface s, float width) {
  float x = min(surfaceRim(s, width), 0.985) * smoothstep(0.15, 0.85, s.slope);
  return normalize(vec3(s.n * x, sqrt(1.0 - x * x)));
}

float domeHeight(Surface s, float width) {
  float x = surfaceRim(s, width);
  return sqrt(max(1.0 - x * x, 0.0));
}


const float m_box = 1.8;
const float m_ramp = 0.19;
const float m_refPx = 0.005;

vec4 material(Surface s) {
  float time = s.time * P_speed;
  vec2 obj = vec2(s.p.x, -s.p.y) / m_box;
  float roundness = pow(smoothstep(0.0, m_ramp, -s.d), 0.25);
  float alphaIn = s.cov;

  vec2 suv = rot2(P_angle * PI / 180.0) * obj;
  suv *= mix(4.0, 1.0, P_size);
  vec2 iuv = suv;
  vec2 ouv = suv;
  iuv.y += P_innerDistortion * (1.0 - smoothstep(0.0, 1.0, length(0.4 * iuv)));
  iuv.y -= 0.4 * P_innerDistortion;
  iuv.y += 0.7 * P_offset * roundness;
  ouv.y += P_outerDistortion * (1.0 - smoothstep(0.0, 1.0, length(0.4 * ouv)));
  ouv.y -= 0.4 * P_outerDistortion;

  float swirlIn = P_innerDistortion * roundness;
  float swirlOut = P_outerDistortion;
  float k = m_refPx / s.px;
  for (int i = 1; i < 5; i++) {
    float fi = float(i);
    float stretchIn = max(length(dFdx(iuv)), length(dFdy(iuv))) * k;
    float sIn = swirlIn / (1.0 + stretchIn * 8.0);
    iuv.x += sIn / fi * cos(time + fi * 2.9 * iuv.y);
    iuv.y += sIn / fi * cos(time + fi * 1.5 * iuv.x);
    float stretchOut = max(length(dFdx(ouv)), length(dFdy(ouv))) * k;
    float sOut = swirlOut / (1.0 + stretchOut * 8.0);
    ouv.x += sOut / fi * cos(time + fi * 2.9 * ouv.y);
    ouv.y += sOut / fi * cos(time + fi * 1.5 * ouv.x);
  }

  float innerShape = exp(-1.5 * dot(iuv, iuv)) * (0.01 + 0.99 * P_innerGlow) * alphaIn;
  float outerShape = exp(-1.5 * dot(ouv, ouv)) * P_outerGlow * P_outerGlow * (1.0 - alphaIn);

  float n = N_colors;
  float mixer = (innerShape + outerShape) * n;
  vec4 g = C_colors(0);
  g.rgb *= g.a;
  float mask = smoothstep(0.0, 1.0, clamp(mixer, 0.0, 1.0));
  for (int i = 2; i <= 6; i++) {
    if (float(i) > n) break;
    float m = smoothstep(0.0, 1.0, clamp(mixer - float(i - 1), 0.0, 1.0));
    vec4 c = C_colors(i - 1);
    c.rgb *= c.a;
    g = mix(g, c, m);
  }
  vec3 col = g.rgb * mask;
  float alpha = g.a * mask;
  float innerA = C_inner.a * alphaIn;
  col += C_inner.rgb * innerA * (1.0 - alpha);
  alpha += innerA * (1.0 - alpha);
  if (alpha < 1e-4) return vec4(0.0);
  return vec4(col / alpha, alpha);
}


void main() {

  float unit = min(uResolution.x, uResolution.y) * 0.5;
  vec2 frag = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 p = (frag - uResolution * 0.5) / unit;
  float px = 1.0 / unit;
  float bw = max(uSurface.x, px);
  float e = clamp(bw * 0.2, px * 1.5, max(bw * 0.5, px * 1.5));
  float d = shapeAt(p);
  float aa = clamp(length(vec2(dFdx(d), dFdy(d))), px * 0.5, px * 1.5);
  vec2 g = vec2(0.0);
  Surface s;
  s.p = p;
  s.uv = frag / uResolution;
  s.frag = frag;
  s.res = uResolution;
  s.unit = unit;
  s.px = px;
  s.d = d;
  s.aa = aa;
  s.cov = clamp(0.5 - d / aa, 0.0, 1.0);
  s.slope = length(g);
  s.n = s.slope > 1e-5 ? g / s.slope : vec2(0.0);
  s.time = uTime;

  vec4 m = material(s);
  float reach = 1.0 - smoothstep(MATERIAL_REACH * 0.55, MATERIAL_REACH, d);
  float a = clamp(MATERIAL_OUTSIDE ? m.a * max(reach, s.cov) : m.a * s.cov, 0.0, 1.0);
  outColor = vec4(clamp(m.rgb, 0.0, 1.0) * a, a);
}
`;

export interface LogoShaderParams {
  colors: string[];
  inner: string;
  innerGlow: number;
  outerGlow: number;
  innerDistortion: number;
  outerDistortion: number;
  offset: number;
  angle: number;
  size: number;
  speed: number;
}

const DEFAULTS: LogoShaderParams = {
  colors: ["#333333", "#e7e6df"],
  inner: "#fafaf5",
  innerGlow: 1,
  outerGlow: 0,
  innerDistortion: 0.8,
  outerDistortion: 0.6,
  offset: 0,
  angle: 0,
  size: 0.8,
  speed: 1,
};

export interface LogoShader {
  /** true cuando el campo de distancias ya está en la GPU. */
  readonly ready: boolean;
  /** Dibuja un cuadro; el canvas debe tener ya su tamaño final en píxeles. */
  render(timeSec: number): void;
  dispose(): void;
}

const toRgba = (value: string): [number, number, number, number] => {
  const hex = String(value || "#ffffff").replace("#", "");
  const full =
    hex.length <= 4
      ? hex
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : hex;
  const channel = (i: number) => parseInt(full.slice(i, i + 2), 16) / 255;
  return [channel(0), channel(2), channel(4), full.length >= 8 ? channel(6) : 1];
};

/** Transformada de distancias 1D (Felzenszwalb) sobre una fila o columna de la rejilla. */
const solve = (
  grid: Float64Array,
  offset: number,
  stride: number,
  length: number,
  f: Float64Array,
  v: Int32Array,
  z: Float64Array,
) => {
  for (let i = 0; i < length; i++) f[i] = grid[offset + i * stride]!;
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  const cut = (q: number, a: number) => (f[q]! + q * q - (f[a]! + a * a)) / (2 * q - 2 * a);
  for (let q = 1; q < length; q++) {
    let s = cut(q, v[k]!);
    while (s <= z[k]!) {
      k--;
      s = cut(q, v[k]!);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < length; q++) {
    while (z[k + 1]! < q) k++;
    grid[offset + q * stride] = (q - v[k]!) * (q - v[k]!) + f[v[k]!]!;
  }
};

const distances = (grid: Float64Array, width: number, height: number) => {
  const size = Math.max(width, height);
  const f = new Float64Array(size);
  const v = new Int32Array(size);
  const z = new Float64Array(size + 1);
  for (let x = 0; x < width; x++) solve(grid, x, width, height, f, v, z);
  for (let y = 0; y < height; y++) solve(grid, y * width, 1, width, f, v, z);
};

interface Field {
  data: Float32Array;
  width: number;
  height: number;
}

const loadField = (src: string): Promise<Field> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const long = 640;
      const ratio = image.width / image.height || 1;
      const width = Math.round(ratio >= 1 ? long : long * ratio);
      const height = Math.round(ratio >= 1 ? long / ratio : long);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return reject(new Error("2d context unavailable"));
      context.drawImage(image, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      const outer = new Float64Array(width * height);
      const inner = new Float64Array(width * height);
      for (let i = 0; i < width * height; i++) {
        const a = pixels[i * 4 + 3]! / 255;
        const edge = 0.5 - a;
        outer[i] = a >= 1 ? 0 : a <= 0 ? 1e20 : edge > 0 ? edge * edge : 0;
        inner[i] = a <= 0 ? 0 : a >= 1 ? 1e20 : edge < 0 ? edge * edge : 0;
      }
      distances(outer, width, height);
      distances(inner, width, height);
      const unit = Math.min(width, height) / 2;
      const data = new Float32Array(width * height);
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.sqrt(outer[i]!) - Math.sqrt(inner[i]!)) / unit;
      resolve({ data, width, height });
    };
    image.onerror = reject;
    image.src = src;
  });

const fieldCache = new Map<string, Promise<Field>>();
/** Calcula (una sola vez) el campo de distancias del logo; se puede llamar antes para precargarlo. */
export const preloadLogoField = (src: string): Promise<Field> => {
  let promise = fieldCache.get(src);
  if (!promise) {
    promise = loadField(src);
    promise.catch(() => fieldCache.delete(src));
    fieldCache.set(src, promise);
  }
  return promise;
};

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn("logo-shader:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

/** Parámetros del material empaquetados para los uniforms uMatP (8 vec4) y uMatC (16 vec4). */
const pack = (p: LogoShaderParams) => {
  const floats = new Float32Array(32);
  const palette = new Float32Array(64);
  const list = (Array.isArray(p.colors) ? p.colors : [p.colors]).slice(0, 6);
  list.forEach((value, index) => palette.set(toRgba(value), index * 4));
  floats[0] = list.length;
  palette.set(toRgba(p.inner), 24);
  floats[1] = Number(p.innerGlow) || 0;
  floats[2] = Number(p.outerGlow) || 0;
  floats[3] = Number(p.innerDistortion) || 0;
  floats[4] = Number(p.outerDistortion) || 0;
  floats[5] = Number(p.offset) || 0;
  floats[6] = Number(p.angle) || 0;
  floats[7] = Number(p.size) || 0;
  floats[8] = Number(p.speed) || 0;
  return { floats, palette };
};

/**
 * Crea el shader del logo sobre `canvas`. `src` es una imagen (con transparencia) de la
 * silueta; el canvas debe tener la misma proporción que esa imagen. Devuelve null si el
 * navegador no soporta WebGL2.
 */
export function createLogoShader(
  canvas: HTMLCanvasElement,
  src: string,
  overrides: Partial<LogoShaderParams> = {},
  onReady?: () => void,
  onError?: () => void,
): LogoShader | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
  });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, "aPosition");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("logo-shader:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const loc = (name: string) => gl.getUniformLocation(program, name);
  const uResolution = loc("uResolution");
  const uFieldScale = loc("uFieldScale");
  const uTime = loc("uTime");
  const uMatP = loc("uMatP");
  const uMatC = loc("uMatC");
  const uSurface = loc("uSurface");
  const uField = loc("uField");
  const texture = gl.createTexture();
  const { floats, palette } = pack({ ...DEFAULTS, ...overrides });
  let field: Field | null = null;
  let alive = true;

  preloadLogoField(src)
    .then((result) => {
      if (!alive) return;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R16F,
        result.width,
        result.height,
        0,
        gl.RED,
        gl.FLOAT,
        result.data,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      field = result;
      onReady?.();
    })
    .catch(() => onError?.());

  return {
    get ready() {
      return field !== null;
    },
    render(timeSec) {
      if (!field) return;
      const width = canvas.width;
      const height = canvas.height;
      const fieldUnit = Math.min(field.width, field.height) / 2;
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform2f(uResolution, width, height);
      gl.uniform2f(uFieldScale, fieldUnit / field.width, fieldUnit / field.height);
      gl.uniform1f(uTime, timeSec);
      gl.uniform4fv(uMatP, floats);
      gl.uniform4fv(uMatC, palette);
      gl.uniform4f(uSurface, 0.04, 0, 0, 0);
      gl.uniform1i(uField, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      alive = false;
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
