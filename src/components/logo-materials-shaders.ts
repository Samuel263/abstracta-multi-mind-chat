/* Generado a partir de los materiales BiteMark (Paper Shaders, Apache-2.0; Shaders.com, MIT). Solo los fragment shaders. */

export const FRAG_ICE = `#version 300 es
precision highp float;
#define PI 3.14159265359
#define TAU 6.28318530718
#define MATERIAL_OUTSIDE false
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
#define C_lit uMatC[0]
#define C_shadow uMatC[1]
#define P_bevel uMatP[0].x
#define P_density uMatP[0].y
#define P_frost uMatP[0].z
#define P_reach uMatP[0].w
#define P_scale uMatP[1].x
#define P_sparkle uMatP[1].y
#define P_gloss uMatP[1].z
#define P_angle uMatP[1].w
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


uint m_hash(ivec2 c, uint k) {
  uvec2 v = uvec2(c) * 1664525u + uvec2(1013904223u, 1013904223u + k * 2654435769u);
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v ^= v >> 16u;
  return v.x ^ v.y;
}

float m_grad(uint h, float x, float y) {
  uint k = h & 7u;
  float u = k < 4u ? x : y;
  float v = 2.0 * (k < 4u ? y : x);
  return ((k & 1u) != 0u ? -u : u) + ((k & 2u) != 0u ? -v : v);
}

float m_noise(vec2 p) {
  vec2 fl = floor(p);
  ivec2 i = ivec2(fl);
  vec2 f = p - fl;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = m_grad(m_hash(i, 0u), f.x, f.y);
  float b = m_grad(m_hash(i + ivec2(1, 0), 0u), f.x - 1.0, f.y);
  float c = m_grad(m_hash(i + ivec2(0, 1), 0u), f.x, f.y - 1.0);
  float d = m_grad(m_hash(i + ivec2(1, 1), 0u), f.x - 1.0, f.y - 1.0);
  return 0.6616 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float m_worley(vec2 p) {
  vec2 fl = floor(p);
  ivec2 i = ivec2(fl);
  vec2 f = p - fl;
  float best = 1e6;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 c = i + ivec2(x, y);
      vec2 o = vec2(float(m_hash(c, 1u) >> 8u), float(m_hash(c, 2u) >> 8u)) / 16777216.0;
      vec2 diff = vec2(x, y) + o - f;
      best = min(best, dot(diff, diff));
    }
  }
  return best;
}

float f_facet(vec2 p) {
  vec2 fl = floor(p);
  ivec2 i = ivec2(fl);
  vec2 f = p - fl;
  float first = 9.0;
  float second = 9.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 c = i + ivec2(x, y);
      vec2 o = vec2(float(m_hash(c, 1u) >> 8u), float(m_hash(c, 2u) >> 8u)) / 16777216.0;
      float d = length(vec2(x, y) + o - f);
      if (d < first) { second = first; first = d; } else if (d < second) second = d;
    }
  }
  return 1.0 - clamp((second - first) * 2.4, 0.0, 1.0);
}

// Hielo: bloque tallado que refracta un entorno frío, con núcleo lechoso, planos de fractura y burbujas.
float fbm(vec2 p) {
  return m_noise(p) * 0.58 + m_noise(p * 2.07 + 11.0) * 0.29 + m_noise(p * 4.3 + 23.0) * 0.13;
}

// Celdas de Voronoi: x,y = azar de la celda, z = distancia al borde.
vec3 cells(vec2 p) {
  vec2 fl = floor(p);
  ivec2 i = ivec2(fl);
  vec2 f = p - fl;
  float first = 9.0;
  float second = 9.0;
  vec2 id = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 c = i + ivec2(x, y);
      vec2 o = vec2(float(m_hash(c, 1u) >> 8u), float(m_hash(c, 2u) >> 8u)) / 16777216.0;
      float d = length(vec2(x, y) + o - f);
      if (d < first) { second = first; first = d; id = o; } else if (d < second) second = d;
    }
  }
  return vec3(id, second - first);
}

// Relieve de la cara: bisel redondeado, abultado suave, golpes y facetas.
float iceHeight(vec2 p) {
  float x = clamp(-shapeAt(p) / 0.085, 0.0, 1.0);
  float bevel = sqrt(x * (2.0 - x));
  float dome = texture(uSurf, p * uFieldScale + 0.5).x;
  vec2 w = p + vec2(fbm(p * 2.0), fbm(p * 2.0 + 7.0)) * 0.22;
  vec3 c = cells(w * 3.4);
  float facet = dot(c.xy - 0.5, fract(w * 3.4) - 0.5) * min(c.z * 3.0, 1.0);
  return bevel * 0.075 + clamp(dome, 0.0, 1.0) * 0.05 + fbm(p * 4.0) * 0.017 + fbm(p * 11.0 + 3.0) * 0.0022 + facet * 0.02;
}

// Entorno reflejado: cielo claro arriba, sombra fría abajo y dos luces de borde nítido.
vec3 room(vec3 r) {
  float up = -r.y;
  vec3 col = mix(vec3(0.03, 0.12, 0.22), vec3(0.62, 0.80, 0.92), smoothstep(-0.7, 0.75, up));
  float k = up * 0.8 - r.x * 0.6 + fbm(r.xy * 2.3) * 0.35;
  col += vec3(0.6) * smoothstep(0.32, 0.46, k) * (1.0 - smoothstep(0.55, 0.75, k));
  float k2 = r.x * 0.9 + up * 0.25 + fbm(r.xy * 3.1 + 5.0) * 0.3;
  col += vec3(0.4, 0.5, 0.6) * smoothstep(0.48, 0.57, k2) * (1.0 - smoothstep(0.6, 0.7, k2));
  return col;
}

// Una burbuja: borde oscuro, interior claro y un punto de luz.
vec3 bubbles(vec3 col, vec2 p, float scale, float seed) {
  vec2 q = p * scale + seed;
  vec2 fl = floor(q);
  ivec2 c = ivec2(fl);
  uint h = m_hash(c, 7u);
  if ((h & 7u) > 2u) return col;
  vec2 o = 0.25 + 0.5 * vec2(float(m_hash(c, 8u) >> 8u), float(m_hash(c, 9u) >> 8u)) / 16777216.0;
  float rad = 0.07 + float((h >> 8u) & 255u) / 255.0 * 0.13;
  vec2 v = (q - fl - o) / rad;
  float d = length(v);
  if (d > 1.0) return col;
  col = mix(col, col * 0.55, smoothstep(0.45, 0.85, d) * (1.0 - smoothstep(0.9, 1.0, d)));
  col += vec3(0.5, 0.6, 0.65) * (1.0 - smoothstep(0.0, 0.75, d)) * 0.45;
  col += vec3(1.0) * (1.0 - smoothstep(0.1, 0.35, length(v + vec2(0.35, 0.4))));
  return col;
}

vec4 material(Surface s) {
  if (s.d > 0.02) return vec4(0.0);
  float light = uMatP[0].x;
  float e = max(s.px * 1.5, 0.009);
  vec3 n = normalize(vec3(
    (iceHeight(s.p - vec2(e, 0.0)) - iceHeight(s.p + vec2(e, 0.0))) / (2.0 * e),
    (iceHeight(s.p - vec2(0.0, e)) - iceHeight(s.p + vec2(0.0, e))) / (2.0 * e),
    1.0));
  float thick = smoothstep(0.0, 0.16, -s.d);

  // Lo que se ve a través: luz fría muy deformada por la cara irregular.
  vec2 q = s.p + n.xy * 0.34;
  float behind = fbm(q * 2.4 + 4.0) + q.y * 0.35;
  vec3 through = mix(C_shadow.rgb, C_lit.rgb, smoothstep(-0.34, 0.62, behind));
  // El grosor absorbe primero el rojo: de ahí el azul verdoso del hielo.
  vec3 col = through * exp(-vec3(1.15, 0.36, 0.14) * thick * mix(0.8, 0.5, light));

  // Núcleo lechoso con agujas, el aire que queda atrapado al congelarse.
  vec2 m = s.p + n.xy * 0.08;
  float needles = smoothstep(-0.25, 0.4, fbm(m * 9.0 + 9.0 + fbm(m * 5.0) * 1.4));
  float milk = smoothstep(-0.24, 0.3, fbm(m * 2.6 + 31.0)) * thick;
  col = mix(col, vec3(0.87, 0.93, 0.96), clamp(milk * (0.38 + needles * 0.52 + light * 0.1), 0.0, 0.8));

  // Planos de fractura: láminas que brillan hacia un lado, no líneas sueltas.
  vec2 fp = mat2(0.82, -0.57, 0.57, 0.82) * (s.p + n.xy * 0.12);
  vec3 f = cells(fp * vec2(1.8, 3.8) + fbm(fp * 4.0) * 0.5);
  float sheet = step(0.66, f.x) * smoothstep(0.0, 0.5, f.z) * (1.0 - smoothstep(0.1, 0.75, f.z + f.y * 0.3));
  col = mix(col, vec3(0.93, 0.98, 1.0), sheet * 0.7);
  float hair = (1.0 - smoothstep(0.0, 0.035, f.z)) * smoothstep(0.02, 0.3, fbm(fp * 3.0 + 17.0));
  col = mix(col, vec3(0.9, 0.97, 1.0), hair * 0.55);

  col = bubbles(col, m, 11.0, 0.0);
  col = mix(col, bubbles(col, m + n.xy * 0.05, 23.0, 40.0), 0.5);

  // Reflejo de Fresnel sobre la cara mojada.
  float fres = 0.07 + 0.93 * pow(1.0 - clamp(n.z, 0.0, 1.0), 2.2);
  vec3 refl = room(reflect(vec3(0.0, 0.0, -1.0), n));
  col = mix(col, refl, clamp(fres, 0.0, 0.85));
  vec3 L = normalize(vec3(-0.5, -0.65, 0.55));
  float spec = pow(clamp(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 40.0);
  col += spec * 0.55 + max(dot(refl - 0.85, vec3(0.45)), 0.0) * 0.3;

  // Escarcha fina que se agarra a los bordes.
  float rime = smoothstep(0.05, 0.4, fbm(s.p * 4.5 + 61.0)) * (1.0 - thick * 0.8);
  float grain = smoothstep(-0.15, 0.55, m_noise(s.p * 48.0));
  col = mix(col, vec3(0.94, 0.97, 1.0), rime * grain * 0.6);

  // Canto: luz atrapada abajo a la derecha y una arista que recorta la silueta.
  float edge = 1.0 - smoothstep(0.012, 0.05, -s.d);
  float lit = clamp(dot(s.n, normalize(vec2(-0.55, -0.83))) * 0.5 + 0.5, 0.0, 1.0);
  vec3 rimDark = mix(vec3(0.30, 0.56, 0.72), vec3(0.09, 0.30, 0.48), light);
  col = mix(col, mix(rimDark, vec3(0.95, 0.99, 1.0), smoothstep(0.45, 0.95, lit)), edge * 0.7);
  float inner = smoothstep(0.02, 0.045, -s.d) * (1.0 - smoothstep(0.045, 0.085, -s.d));
  col += vec3(0.45, 0.6, 0.68) * inner * (1.0 - lit) * 0.35;

  // Destello que cruza cada tanto.
  float sweep = exp(-pow((s.p.x + s.p.y * 0.6 - (mod(s.time * 0.5, 7.0) - 2.5)) * 6.0, 2.0));
  col += sweep * (0.12 + fres * 0.5);
  return vec4(col, 1.0);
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
  vec2 g = vec2(shapeAt(p + vec2(e, 0.0)) - shapeAt(p - vec2(e, 0.0)), shapeAt(p + vec2(0.0, e)) - shapeAt(p - vec2(0.0, e))) / (2.0 * e);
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
