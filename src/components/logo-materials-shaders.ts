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

// Misma receta que la escarcha del composer: facetas de cristal, grano y borde helado.
float frostHeight(vec2 p) {
  vec2 w = p + vec2(m_noise(p * 3.0), m_noise(p * 3.0 + 40.0)) * 0.06;
  float facets = f_facet(w * 6.5);
  float fine = f_facet(w * 15.0 + 7.0);
  float body = m_noise(w * 8.0) * 0.5 + 0.5;
  float grain = m_noise(p * 34.0) * 0.5 + 0.5;
  return facets * 0.36 + fine * 0.26 + body * 0.1 + grain * 0.34;
}

vec4 material(Surface s) {
  if (s.d > 0.02) return vec4(0.0);
  // Volumen: superficie inflada (tubo redondeado), x = altura, yz = pendiente.
  vec4 sf = texture(uSurf, s.p * uFieldScale + 0.5);
  float q = 1.0 - clamp(sf.x, 0.0, 1.0);
  float steep = q / max(sqrt(max(1.0 - q * q, 0.0)), 0.3);
  vec2 dome = -sf.yz * steep * 0.8;
  // Los cristales se curvan con la superficie en vez de ir pegados en plano.
  vec2 wrapped = s.p + sf.yz * q * 0.025;
  float e = max(s.px, 0.012);
  float h = frostHeight(wrapped);
  vec2 slope = vec2(frostHeight(wrapped - vec2(e, 0.0)) - frostHeight(wrapped + vec2(e, 0.0)),
                    frostHeight(wrapped - vec2(0.0, e)) - frostHeight(wrapped + vec2(0.0, e))) / (2.0 * e);
  vec3 body = normalize(vec3(dome, 1.0));
  vec3 n = normalize(vec3(dome + slope * 0.085, 1.0));
  vec3 L = normalize(vec3(-0.55, -0.65, 0.52));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  // La forma manda en la luz; el grano solo la matiza.
  float shape = dot(body, L) * 0.5 + 0.5;
  float detail = dot(n, L) - dot(body, L);
  float tone = clamp(smoothstep(0.3, 1.0, shape) + detail * 0.3 + (h - 0.5) * 0.3, 0.0, 1.0);
  vec3 mid = mix(C_shadow.rgb, C_lit.rgb, 0.56);
  vec3 rgb = tone < 0.5 ? mix(C_shadow.rgb, mid, tone * 2.0) : mix(mid, C_lit.rgb, tone * 2.0 - 1.0);
  // Luz que atraviesa el hielo y rebota en el borde en sombra.
  float bounce = pow(q, 3.0) * clamp(dot(body.xy, -L.xy) * 1.5, 0.0, 1.0);
  rgb = mix(rgb, vec3(0.66, 0.86, 1.0), bounce * 0.7);
  float spec = pow(clamp(dot(body, H), 0.0, 1.0), 38.0) * 0.75 + pow(clamp(dot(n, H), 0.0, 1.0), 22.0) * 0.3;
  float seed = m_noise(wrapped * 27.0 + 13.0) * 0.5 + 0.5;
  float glint = smoothstep(0.76, 0.9, seed) * (0.55 + 0.45 * sin(s.time * 2.2 + seed * 70.0));
  rgb += (1.0 - rgb) * clamp(spec + glint * (0.3 + tone * 0.7), 0.0, 1.0);
  return vec4(rgb, 1.0);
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
