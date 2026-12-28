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

// Hielo macizo: cuerpo liso y translúcido, grietas internas, burbujas y reflejos de vidrio.
// El logo se ve pequeño: pocas formas grandes y contraste alto.
vec2 iceWarp(vec2 p) {
  return p + vec2(m_noise(p * 2.3), m_noise(p * 2.3 + 31.0)) * 0.16;
}

// Fracturas finas y quebradas; la máscara deja zonas de hielo limpio.
float crack(vec2 p, float scale, float seed) {
  float edge = f_facet(iceWarp(p) * scale + seed);
  float mask = smoothstep(-0.12, 0.34, m_noise(p * 2.0 + seed * 3.0));
  return smoothstep(0.82, 0.99, edge) * mask;
}

vec4 material(Surface s) {
  if (s.d > 0.02) return vec4(0.0);
  // Volumen: superficie inflada (tubo redondeado), x = altura, yz = pendiente.
  vec4 sf = texture(uSurf, s.p * uFieldScale + 0.5);
  float q = 1.0 - clamp(sf.x, 0.0, 1.0);
  float steep = q / max(sqrt(max(1.0 - q * q, 0.0)), 0.3);
  vec2 dome = -sf.yz * steep * 0.9;

  // Superficie derretida: ondulaciones amplias, sin grano.
  float e = 0.03;
  vec2 w = s.p * 3.2;
  vec2 wave = vec2(m_noise(w + vec2(e, 0.0)) - m_noise(w - vec2(e, 0.0)),
                   m_noise(w + vec2(0.0, e)) - m_noise(w - vec2(0.0, e))) / (2.0 * e);
  vec3 n = normalize(vec3(dome + wave * 0.22, 1.0));
  vec3 L = normalize(vec3(-0.55, -0.65, 0.52));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));

  // Refracción: lo que hay dentro se deforma según la superficie.
  vec2 inside = s.p + n.xy * 0.09;

  // Color según grosor: borde claro y centro azul profundo.
  float thick = smoothstep(0.0, 0.17, -s.d);
  vec3 pale = C_lit.rgb;
  vec3 deep = C_shadow.rgb;
  vec3 mid = mix(deep, pale, 0.52) * vec3(0.82, 1.02, 1.08);
  float cloud = m_noise(iceWarp(inside) * 2.6) * 0.5 + 0.5;
  float depth = clamp(thick * 0.82 + (cloud - 0.5) * 0.9, 0.0, 1.0);
  vec3 rgb = mix(pale, mid, smoothstep(0.08, 0.5, depth));
  rgb = mix(rgb, deep, smoothstep(0.45, 0.98, depth));

  // Corazón lechoso, como el aire atrapado al congelarse.
  float milk = smoothstep(0.12, 0.6, m_noise(inside * 3.4 + 17.0));
  rgb = mix(rgb, pale, milk * thick * 0.14);

  // Dos capas de grietas a distinta profundidad, con su sombra al lado.
  float near = crack(s.p + n.xy * 0.04, 3.1, 3.0);
  float nearShadow = crack(s.p + n.xy * 0.04 - vec2(0.018, 0.022), 3.1, 3.0);
  float far = crack(s.p + n.xy * 0.16, 5.4, 11.0);
  rgb = mix(rgb, deep * 0.75, clamp(nearShadow - near, 0.0, 1.0) * 0.45);
  rgb = mix(rgb, pale, far * 0.28);
  rgb = mix(rgb, vec3(0.95, 0.99, 1.0), near * 0.75);

  // Burbujas.
  float bubble = 1.0 - smoothstep(0.012, 0.035, m_worley(inside * 7.0));
  bubble *= smoothstep(0.1, 0.4, m_noise(inside * 3.0 + 57.0));
  rgb = mix(rgb, vec3(0.9, 0.98, 1.0), bubble * 0.8);

  // Luz que entra arriba y se concentra abajo, del lado contrario.
  float caustic = pow(q, 2.0) * clamp(dot(n.xy, -L.xy) * 1.4, 0.0, 1.0);
  rgb = mix(rgb, vec3(0.55, 0.93, 1.0), caustic * 0.65);
  rgb *= 0.74 + 0.24 * clamp(dot(n, L) + 0.45, 0.0, 1.0);

  // Reflejos duros de superficie mojada.
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  float band = smoothstep(0.1, 0.16, -r.y - r.x * 0.45) * (1.0 - smoothstep(0.36, 0.56, -r.y - r.x * 0.45));
  float sheen = exp(-pow((s.p.x + s.p.y * 0.6 - (mod(s.time * 0.55, 6.0) - 2.5)) * 5.0, 2.0));
  float spec = pow(clamp(dot(n, H), 0.0, 1.0), 70.0);
  float fres = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.0);
  rgb += (1.0 - rgb) * clamp(band * 0.34 + spec * 0.95 + sheen * 0.3 + fres * 0.2, 0.0, 1.0);

  // Arista nítida del bloque.
  float rim = 1.0 - smoothstep(0.0, 0.028, -s.d);
  rgb = mix(rgb, mix(mid, vec3(0.93, 0.98, 1.0), clamp(dot(s.n, L.xy) * 0.8 + 0.6, 0.0, 1.0)), rim * 0.85);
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
