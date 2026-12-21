/* Generado a partir de los materiales BiteMark (Paper Shaders, Apache-2.0; Shaders.com, MIT). Solo los fragment shaders. */

export const FRAG_HEAT = `#version 300 es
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
#define C_base uMatC[10]
#define P_innerGlow uMatP[0].y
#define P_outerGlow uMatP[0].z
#define P_contour uMatP[0].w
#define P_angle uMatP[1].x
#define P_noise uMatP[1].y
#define P_speed uMatP[1].z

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


const float m_box = 1.6;

float m_sst(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

float m_lst(float a, float b, float x) {
  return clamp((x - a) / (b - a), 0.0, 1.0);
}

float m_circle(vec2 uv, vec2 c, vec2 r) {
  return 1.0 - m_sst(r.x, r.y, length(uv - c));
}

float m_cdf(float x) {
  float y = x * 0.70710678;
  float y2 = y * y;
  float e = sqrt(1.0 - exp(-y2 * (1.27323954 + 0.147 * y2) / (1.0 + 0.147 * y2)));
  return 0.5 + 0.5 * sign(y) * e;
}

float m_shadow(vec2 uv, float t, float contour) {
  vec2 su = uv;
  float posY = mix(-1.0, 2.0, t);
  su.y -= 0.5;
  float grow = m_sst(0.0, 0.8, posY) * m_lst(1.4, 0.9, posY);
  su *= vec2(1.0, 1.0 + 1.5 * grow);
  su.y += 0.5;
  float outerR = 1.0 - 0.3 * (m_sst(0.1, 0.2, t) * (1.0 - m_sst(0.2, 0.5, t)));
  float s = m_circle(su, vec2(0.5, posY - 0.2), vec2(0.4, outerR));
  s = pow(s, 1.4) * 1.2;
  float pos = posY - uv.y;
  float flat_ = m_lst(-0.4, 0.0, pos) * (1.0 - m_sst(0.0, 1.2, pos));
  flat_ = pow(flat_, 3.0);
  s = mix(flat_, s, 1.0 - m_sst(0.0, 0.3, pos));
  float ang = -2.0 - t * TAU;
  float right = m_circle(uv, vec2(0.95 - 0.2 * cos(ang), 0.4 - 0.1 * sin(ang)), vec2(0.15, 0.3));
  s = mix(s, 0.0, right * m_sst(0.6, 0.7, t) * (1.0 - m_sst(0.8, 0.9, t)));
  float top = m_circle(uv, vec2(0.5, 0.19), vec2(0.05, 0.25));
  top += 2.0 * contour * m_circle(uv, vec2(0.5, 0.19), vec2(0.2, 0.5));
  top *= 0.55 * m_sst(0.2, 0.3, t) * (1.0 - m_sst(0.3, 0.45, t));
  s = mix(s, 0.0, top);
  float leaf = m_circle(uv, vec2(0.53, 0.13), vec2(0.08, 0.19));
  leaf = mix(leaf, 0.0, 1.0 - m_sst(0.4, 0.54, uv.x));
  leaf = mix(0.0, leaf, m_sst(0.0, 0.2, uv.y));
  leaf *= m_sst(0.5, 1.1, posY) * m_sst(1.5, 1.3, posY);
  s += leaf;
  float bottom = m_sst(0.0, 0.4, t) * (1.0 - m_sst(0.6, 0.8, t));
  s = mix(s, 0.0, bottom * m_circle(uv, vec2(0.52, 0.92), vec2(0.09, 0.25)));
  float drift = m_sst(0.0, 0.6, t) * (1.0 - m_sst(0.6, 1.0, t));
  s = mix(s, 0.5, m_circle(uv, vec2(0.0, 1.2 - 0.5 * drift), vec2(0.1, 0.3)));
  s = mix(s, 0.0, m_circle(uv, vec2(1.0, 0.5 + 0.5 * drift), vec2(0.1, 0.3)));
  float rise = m_sst(0.3, 0.4, t);
  s = mix(s, 1.0, m_circle(uv, vec2(0.95, 0.2 + 0.2 * rise * m_sst(0.7, 0.5, t)), vec2(0.07, 0.22)));
  s = mix(s, 1.0, m_circle(uv, vec2(0.95, 0.2 + 0.2 * rise * (1.0 - m_sst(0.5, 0.7, t))), vec2(0.07, 0.22)));
  s /= max(1e-4, m_sst(1.0, 0.85, uv.y));
  return min(s, 1.0);
}

float m_hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453123);
}

vec4 material(Surface s) {
  vec2 tex = s.p / (1.75 * m_box) + 0.5;
  float t = 0.1 * s.time * P_speed - 0.3;
  float t1 = fract(t);
  float t2 = fract(t + 1.0 / 3.0);
  float t3 = fract(t + 2.0 / 3.0);
  float a = -P_angle * PI / 180.0;
  vec2 c = tex - 0.5;
  vec2 au = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a)) + 0.5;

  float shape = clamp(0.5 + s.d / (0.011 * m_box), 0.0, 1.0);
  float sigma = 0.15 * m_box;
  float r = sigma * 0.65;
  float soft = sigma * 0.9;
  float big = m_cdf(s.d / soft) * 0.2;
  big += m_cdf(shapeAt(s.p + vec2(r, 0.0)) / soft) * 0.2;
  big += m_cdf(shapeAt(s.p - vec2(r, 0.0)) / soft) * 0.2;
  big += m_cdf(shapeAt(s.p + vec2(0.0, r)) / soft) * 0.2;
  big += m_cdf(shapeAt(s.p - vec2(0.0, r)) / soft) * 0.2;
  float small = m_cdf(s.d / (0.0185 * m_box));
  float outerBlur = shape * (1.0 - big);
  float innerBlur = (1.0 - shape) * big;
  float contour = (1.0 - shape) * small;

  float inner = 0.8 + 0.8 * innerBlur;
  inner = mix(inner, 0.0, m_shadow(au, t1, innerBlur));
  inner = mix(inner, 0.0, m_shadow(au, t2, innerBlur));
  inner = mix(inner, 0.0, m_shadow(au, t3, innerBlur));
  inner *= 2.0 * P_innerGlow;
  inner += P_contour * 2.0 * contour;
  inner = min(1.0, inner) * (1.0 - shape);

  float band = fract(t1 * 3.0 - 0.1);
  float outer = 0.9 * pow(outerBlur, 0.8);
  float y = fract(au.y - band);
  outer *= 0.5 + m_sst(0.3, 0.65, y) * (1.0 - m_sst(0.65, 1.0, y));
  outer *= 5.0 * P_outerGlow * P_outerGlow;

  inner = pow(inner, 1.2);
  float heat = clamp(inner + outer, 0.0, 1.0);
  heat += (0.005 + 0.35 * P_noise) * (m_hash(s.frag * 0.01) - 0.5);

  float n = N_colors;
  float mixer = heat * n;
  vec4 g = C_colors(0);
  g.rgb *= g.a;
  float fade = clamp(mixer, 0.0, 1.0);
  for (int i = 2; i <= 10; i++) {
    if (float(i) > n) break;
    float m = clamp(mixer - float(i - 1), 0.0, 1.0);
    vec4 k = C_colors(i - 1);
    k.rgb *= k.a;
    g = mix(g, k, m);
  }
  vec3 col = g.rgb * fade;
  float alpha = g.a * fade;
  float back = C_base.a * s.cov;
  col += C_base.rgb * back * (1.0 - alpha);
  alpha += back * (1.0 - alpha);
  col += 0.02 * alpha * (m_hash(s.frag * 0.01 + 1.0) - 0.5);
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

export const FRAG_SWIRL = `#version 300 es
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

export const FRAG_NEBULA = `#version 300 es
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
#define C_gas uMatC[0]
#define C_veil uMatC[1]
#define C_core uMatC[2]
#define P_density uMatP[0].x
#define P_cavity uMatP[0].y
#define P_dust uMatP[0].z
#define P_billow uMatP[0].w
#define P_gasScale uMatP[1].x
#define P_stars uMatP[1].y
#define P_glass uMatP[1].z
#define P_bevel uMatP[1].w
#define P_variation uMatP[2].x
#define P_speed uMatP[2].y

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


uint m_hash(uvec3 v) {
  uint h = v.x * 0x8da6b343u ^ v.y * 0xd8163841u ^ v.z * 0xcb1ab31fu;
  h ^= h >> 16u;
  h *= 0x7feb352du;
  h ^= h >> 15u;
  h *= 0x846ca68bu;
  h ^= h >> 16u;
  return h;
}

float m_grad3(uint h, vec3 f) {
  h &= 15u;
  float u = h < 8u ? f.x : f.y;
  float v = h < 4u ? f.y : ((h == 12u || h == 14u) ? f.x : f.z);
  return ((h & 1u) != 0u ? -u : u) + ((h & 2u) != 0u ? -v : v);
}

float m_noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  uvec3 c = uvec3(ivec3(i));
  float a = m_grad3(m_hash(c), f);
  float b = m_grad3(m_hash(c + uvec3(1u, 0u, 0u)), f - vec3(1.0, 0.0, 0.0));
  float d = m_grad3(m_hash(c + uvec3(0u, 1u, 0u)), f - vec3(0.0, 1.0, 0.0));
  float e = m_grad3(m_hash(c + uvec3(1u, 1u, 0u)), f - vec3(1.0, 1.0, 0.0));
  float g = m_grad3(m_hash(c + uvec3(0u, 0u, 1u)), f - vec3(0.0, 0.0, 1.0));
  float k = m_grad3(m_hash(c + uvec3(1u, 0u, 1u)), f - vec3(1.0, 0.0, 1.0));
  float l = m_grad3(m_hash(c + uvec3(0u, 1u, 1u)), f - vec3(0.0, 1.0, 1.0));
  float m = m_grad3(m_hash(c + uvec3(1u, 1u, 1u)), f - vec3(1.0, 1.0, 1.0));
  return 0.982 * mix(mix(mix(a, b, w.x), mix(d, e, w.x), w.y), mix(mix(g, k, w.x), mix(l, m, w.x), w.y), w.z);
}

float m_grad2(uint h, vec2 f) {
  h &= 7u;
  float u = h < 4u ? f.x : f.y;
  float v = 2.0 * (h < 4u ? f.y : f.x);
  return ((h & 1u) != 0u ? -u : u) + ((h & 2u) != 0u ? -v : v);
}

float m_noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  uvec3 c = uvec3(uvec2(ivec2(i)), 0u);
  float a = m_grad2(m_hash(c), f);
  float b = m_grad2(m_hash(c + uvec3(1u, 0u, 0u)), f - vec2(1.0, 0.0));
  float d = m_grad2(m_hash(c + uvec3(0u, 1u, 0u)), f - vec2(0.0, 1.0));
  float e = m_grad2(m_hash(c + uvec3(1u, 1u, 0u)), f - vec2(1.0, 1.0));
  return 0.6616 * mix(mix(a, b, w.x), mix(d, e, w.x), w.y);
}

float m_worley(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  float best = 1e6;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      uint h = m_hash(uvec3(uvec2(ivec2(i + o)), 9u));
      vec2 r = vec2(float(h & 65535u), float(h >> 16u)) / 65535.0;
      vec2 q = o + r - f;
      best = min(best, dot(q, q));
    }
  }
  return best;
}

vec3 m_stars(vec2 p, float vf, vec2 rad, vec2 keep, vec2 bright, float rate, float spread, float t, vec3 from, vec3 to, float tint) {
  float v = m_noise2(p * vf) * 0.5 + 0.5;
  float tw = 0.175;
  float shimmer = 1.0 - tw + sin(t * rate + v * spread) * tw;
  float g = (1.0 - smoothstep(0.0005, rad.x + v * rad.y, m_worley(p))) * smoothstep(keep.x, keep.y, v);
  return mix(from, to, v) * g * (bright.x + v * v * bright.y) * shimmer * tint * P_stars;
}

void m_medium(vec3 p, float freq, float drift, float seed, float billow, out float dens, out float mid, out float fine) {
  vec3 q = vec3(
    p.x * freq + drift + seed,
    p.y * freq - drift * 0.7 + seed * 0.53,
    p.z * freq * 1.25 + drift * 1.3 + seed * 0.79
  );
  float warp = m_noise3(q * 0.5 + vec3(drift * 1.4, 0.0, -drift * 0.9));
  vec3 qw = q + vec3(warp, -warp * 0.73, warp * 0.41) * billow;
  mid = m_noise3(qw * 2.13 + vec3(5.2, 1.3, 8.4));
  fine = m_noise3(qw * 4.31 + vec3(9.1, 3.7, 1.2));
  dens = (m_noise3(qw) + mid * 0.5 + fine * 0.27) * 0.57;
}

vec3 m_toLab(vec3 c) {
  vec3 lms = vec3(
    dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
    dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
    dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005))
  );
  lms = sign(lms) * pow(abs(lms), vec3(1.0 / 3.0));
  return vec3(
    dot(lms, vec3(0.2104542553, 0.793617785, -0.0040720468)),
    dot(lms, vec3(1.9779984951, -2.428592205, 0.4505937099)),
    dot(lms, vec3(0.0259040371, 0.7827717662, -0.808675766))
  );
}

vec3 m_fromLab(vec3 l) {
  vec3 lms = vec3(
    l.x + 0.3963377774 * l.y + 0.2158037573 * l.z,
    l.x - 0.1055613458 * l.y - 0.0638541728 * l.z,
    l.x - 0.0894841775 * l.y - 1.291485548 * l.z
  );
  lms = lms * lms * lms;
  return vec3(
    dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
    dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
    dot(lms, vec3(-0.0041960863, -0.7034186147, 1.707614701))
  );
}

vec3 m_neutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b));
  float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  c -= off;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < 0.76) return c;
  float np = 1.0 - 0.0576 / (peak - 0.52);
  c *= np / peak;
  float g = 1.0 - 1.0 / (0.15 * (peak - np) + 1.0);
  return mix(c, vec3(np), g);
}

float m_box(vec2 e, vec2 at, float r, float gain) {
  return (1.0 - smoothstep(r * 0.2, r, length(e - at))) * gain;
}

float m_studio(vec2 r, vec2 rot, float k, float strength) {
  vec2 e = vec2(r.x * rot.x - r.y * rot.y, r.x * rot.y + r.y * rot.x);
  float sky = smoothstep(-0.7, 0.85, e.y);
  float lum = m_box(e, vec2(0.0, 0.55), k, 1.7);
  lum += m_box(e, vec2(-0.55, 0.18), k * 1.15, 1.05);
  lum += m_box(e, vec2(0.55, 0.1), k, 1.0);
  lum += m_box(e, vec2(0.2, -0.5), k * 1.3, 0.7);
  lum += m_box(e, vec2(-0.35, -0.25), k * 1.1, 0.85);
  return sky * sky * 0.32 + lum * strength;
}

vec4 material(Surface s) {
  if (s.d > 0.02) return vec4(0.0);
  float t = s.time * P_speed;
  vec3 veil = toLinear(C_veil.rgb);
  vec3 core = toLinear(C_core.rgb);
  vec3 labV = m_toLab(veil);
  vec3 labG = m_toLab(toLinear(C_gas.rgb));
  vec3 labC = m_toLab(core);

  vec3 N = domeNormal(s, P_bevel);
  float aspect = s.res.x / s.res.y;
  vec3 view = normalize(vec3((s.uv.x - 0.5) * aspect * 0.6, (s.uv.y - 0.5) * 0.6, -1.0));
  vec2 place = s.p * 0.5;
  vec2 interior = place + N.xy * 0.08;
  float pathLen = 0.9 * P_bevel * domeHeight(s, P_bevel);
  vec2 shear = view.xy * 0.55;

  float freq = P_gasScale * 3.1;
  float drift = t * 0.14;
  float seed = P_variation * 7.31;
  float jit = float(m_hash(uvec3(uvec2(ivec2(s.frag)), 3u)) & 65535u) / 65535.0 * 0.025;
  float macro = m_noise2(vec2(place.x * 1.3 + drift * 0.6 + seed * 0.37, place.y * 1.3 + seed * 0.61)) * 0.5;
  float cav = mix(-0.35, 0.5, P_cavity);
  float billow = P_billow * 0.55;
  float eGain = 0.3 + pathLen * 0.9;
  float aGain = (0.5 + pathLen * 2.2) * P_density * 0.5;

  vec3 trans = vec3(1.0);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float fi = (float(i) + 0.5) / 6.0;
    float z = pathLen * (fi + jit);
    float g;
    float mid;
    float fine;
    m_medium(vec3(interior + shear * z, z), freq, drift, seed, billow, g, mid, fine);
    float wall = smoothstep(0.0, 0.11, pathLen * min(fi, 1.0 - fi));
    float ridge = 1.0 - clamp(abs(fine) * 1.6, 0.0, 1.0);
    float dens = smoothstep(0.0, 0.5, g + macro - cav) * wall * (0.65 + ridge * 0.7);
    float dust = smoothstep(0.45, 0.75, mid) * wall * P_dust;
    vec3 body = max(m_fromLab(mix(mix(labV, labG, smoothstep(0.05, 0.75, dens)), labC, smoothstep(0.85, 1.3, dens))), 0.0);
    float dim = 1.0 - fi * 0.45;
    float haze = smoothstep(-0.7, 0.3, g) * 0.05 * wall;
    vec3 emit = (body * dens + veil * haze) * dim;
    vec3 absorb = vec3(dens * aGain) + vec3(1.5, 1.0, 0.55) * dust * aGain * 2.2;
    acc += emit * trans * eGain;
    trans *= exp(-absorb);
  }

  vec2 farP = (interior + shear * pathLen * 1.1) * 34.0;
  vec3 far = m_stars(farP, 0.13, vec2(0.004, 0.013), vec2(0.35, 0.75), vec2(0.3, 1.2), 1.7, 40.0, t, vec3(0.72, 0.82, 1.0), vec3(1.0, 0.92, 0.82), 1.6);
  vec2 nearP = (interior + shear * pathLen * 0.25) * 19.04 + vec2(7.3, 2.9);
  vec3 near = m_stars(nearP, 0.11, vec2(0.003, 0.01), vec2(0.45, 0.8), vec2(0.35, 1.3), 2.3, 34.0, t, vec3(0.75, 0.85, 1.0), vec3(1.0, 0.95, 0.88), 1.8);

  vec2 ld = vec2(0.70710678, -0.70710678);
  vec3 L = normalize(vec3(ld, 0.7));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float ndh = clamp(dot(N, H), 0.0, 1.0);
  vec3 R = reflect(view, N);
  float fres = 0.04 + 0.96 * pow(1.0 - clamp(-dot(view, N), 0.0, 1.0), 5.0);
  float env = (m_studio(R.xy, ld, 0.2, 0.7) * 0.6 + 0.1) * fres * P_glass;
  float spec = (pow(ndh, 70.0) * 1.3 + pow(ndh, 11.0) * 0.14) * 1.15 * P_glass;

  vec3 floorC = max(m_fromLab(mix(labV, labG, 0.25)), 0.0);
  vec3 rgb = floorC * 0.06 * trans + acc + far * trans + near * mix(trans, vec3(1.0), 0.35);
  rgb += vec3(0.85, 0.92, 1.08) * env + vec3(1.0, 0.98, 0.95) * spec;
  return vec4(toDisplay(m_neutral(rgb)), 1.0);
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
#define C_ice uMatC[0]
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

vec4 material(Surface s) {
  if (s.d > 0.02) return vec4(0.0);
  float t = s.time * P_speed;
  float bw = max(P_bevel, 1e-3);

  float ridge = smoothstep(0.15, 0.85, s.slope);
  float xb = clamp(1.0 + s.d / bw, 0.0, 1.0);
  float xs = clamp(1.0 + s.d / 0.7, 0.0, 1.0);
  float x = min(pow(pow(xb, 4.0) + pow(xs * 0.72, 4.0), 0.25), 0.97) * ridge;
  float slope = x / sqrt(1.0 - x * x);
  vec3 nBase = normalize(vec3(s.n * slope, -1.0));
  float steep = 1.0 / (1.0 + min(slope * slope, 2.0) * 2.0);
  float chord = 0.35 * sqrt(max(1.0 - xs * xs, 0.0));
  vec2 pat = vec2(s.p.x * 0.5 - chord * 0.7, -s.p.y * 0.5 - chord * 0.5);

  float thickness = clamp(chord * 2.0, 0.0, 1.2) * P_density;
  float depthT = clamp(thickness * 1.2, 0.0, 1.0);
  vec3 transmit = exp(-thickness * vec3(1.6, 0.85, 0.45));
  vec3 ice = toLinear(C_ice.rgb);
  vec3 scattered = mix(vec3(1.0), ice, depthT) * transmit;

  float reach = max(P_reach * 0.3, 0.01);
  float field = (1.0 - smoothstep(0.0, reach, chord)) * P_frost;
  vec3 fx = vec3(0.0);
  float glint = 0.0;
  float a = radians(P_angle);
  vec3 L = normalize(vec3(cos(a), sin(a), -0.6));
  vec3 H = normalize(L + vec3(0.0, 0.0, -1.0));
  if (field > 0.0) {
    float fs = P_scale * 60.0;
    float e = 0.004;
    float n0 = m_noise(pat * fs);
    float nx = (m_noise(vec2(pat.x + e, pat.y) * fs) - n0) / e;
    float ny = (m_noise(vec2(pat.x, pat.y + e) * fs) - n0) / e;
    float amp = field * 3.0 * steep;
    float wc = m_worley(pat * P_scale * 40.0);
    fx = vec3(nx * amp * 0.03, ny * amp * 0.03, (1.0 - smoothstep(0.0, 0.25, wc)) * field);
  }
  vec3 n = normalize(vec3(nBase.xy + fx.xy, nBase.z));
  float ndl = dot(n, L);
  float ndh = clamp(dot(n, H), 0.0, 1.0);
  if (field > 0.0) {
    float gf = m_noise(vec2(pat.x * 190.0 + 13.7, pat.y * 190.0 - 4.3)) * 0.5 + 0.5;
    float tw = sin(t * 3.0 + gf * 40.0) * 0.5 + 0.5;
    glint = smoothstep(0.72, 0.96, gf * tw) * (pow(ndh, 6.0) * 0.6 + 0.4) * field * P_sparkle;
  }

  float wrap = ndl * 0.5 + 0.5;
  float sss = pow(max(wrap, 0.0), 0.7);
  float back = clamp(dot(L, vec3(0.0, 0.0, 1.0)) * 0.5 + 0.5, 0.0, 1.0);
  vec3 forward = transmit * back * 0.5 * (1.0 - depthT * 0.4);
  vec3 sssRgb = scattered * (sss * 0.6 + 0.5) + forward * 0.5;
  vec3 frostRgb = vec3(0.95, 0.98, 1.0) * (fx.z * 0.4 + glint * 4.0);

  float graze = 1.0 - clamp(-n.z, 0.0, 1.0);
  vec3 fres = vec3(0.85, 0.93, 1.0) * pow(graze, 3.0) * 0.02 * 1.5;
  float spec = pow(ndh, 16.0) * 0.4 * P_gloss;
  vec3 rgb = sssRgb + vec3(spec) + fres + frostRgb;
  return vec4(toDisplay(rgb), 1.0);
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

export const FRAG_FOIL = `#version 300 es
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
#define P_hueShift uMatP[0].x
#define P_foilScale uMatP[0].y
#define P_saturation uMatP[0].z
#define P_silver uMatP[0].w
#define P_roughness uMatP[1].x
#define P_crinkle uMatP[1].y
#define P_crinkleScale uMatP[1].z
#define P_sparkle uMatP[1].w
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


const vec2 m_LD = vec2(0.5, -0.8660254);
const vec3 m_L = vec3(0.37164709, -0.64371163, -0.66896474);

uint m_rotl(uint x, int k) {
  return (x << uint(k)) | (x >> uint(32 - k));
}

uint m_hashInt(int x, int y) {
  uint seed = 0xdeadbeefu + (2u << 2u) + 13u;
  uint a = seed + uint(x);
  uint b = seed + uint(y);
  uint c = seed;
  c ^= b; c -= m_rotl(b, 14);
  a ^= c; a -= m_rotl(c, 11);
  b ^= a; b -= m_rotl(a, 25);
  c ^= b; c -= m_rotl(b, 16);
  a ^= c; a -= m_rotl(c, 4);
  b ^= a; b -= m_rotl(a, 14);
  c ^= b; c -= m_rotl(b, 24);
  return c;
}

float m_grad(uint h, float x, float y) {
  h &= 7u;
  float u = h < 4u ? x : y;
  float v = 2.0 * (h < 4u ? y : x);
  return ((h & 1u) != 0u ? -u : u) + ((h & 2u) != 0u ? -v : v);
}

float m_noise(vec2 p) {
  int X = int(floor(p.x));
  int Y = int(floor(p.y));
  float fx = p.x - float(X);
  float fy = p.y - float(Y);
  float u = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0);
  float v = fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0);
  float a = m_grad(m_hashInt(X, Y), fx, fy);
  float b = m_grad(m_hashInt(X + 1, Y), fx - 1.0, fy);
  float c = m_grad(m_hashInt(X, Y + 1), fx, fy - 1.0);
  float d = m_grad(m_hashInt(X + 1, Y + 1), fx - 1.0, fy - 1.0);
  return 0.6616 * mix(mix(a, b, u), mix(c, d, u), v);
}

vec3 m_rainbow(float t) {
  return cos((t + vec3(0.0, 1.0 / 3.0, 2.0 / 3.0)) * TAU) * 0.5 + 0.5;
}

vec4 material(Surface s) {
  if (s.d > 0.02) return vec4(0.0);
  float t = s.time * P_speed;
  float sdf = s.d * 0.5;
  vec2 pd = s.p * 0.5;
  vec2 grad = s.n * s.slope;

  float edgeT = clamp(-sdf / 0.06, 0.0, 1.0);
  vec2 base = grad * (1.0 - edgeT) * 0.35;

  float crScale = P_crinkleScale * 1.35;
  float crAmp = P_crinkle * 0.8;
  float neps = 0.02;
  vec2 cq = pd * crScale + vec2(2.7, 11.3);
  float w0 = m_noise(cq);
  float wx = (m_noise(cq + vec2(neps * crScale, 0.0)) - w0) / neps;
  float wy = (m_noise(cq + vec2(0.0, neps * crScale)) - w0) / neps;
  vec3 n = normalize(vec3(base + vec2(wx, wy) * crAmp * 0.4, -1.0));

  float fScale = P_foilScale * 2.2;
  float drift = t * 0.06;
  float blotch = m_noise(pd * fScale + drift * m_LD)
    + m_noise(pd * fScale * 2.1 + vec2(5.2, 9.4) - drift * m_LD * 1.6) * 0.4;
  float tilt = dot(n.xy, m_LD);
  float ramp = dot(pd, m_LD) * 0.8;
  float sv = clamp(P_silver, 0.0, 1.0);
  float s1 = smoothstep(0.0, 0.5, sv);
  float s2 = smoothstep(0.4, 1.0, sv);
  float hue = blotch * 0.45 * mix(1.0, 0.5, s2) + ramp * mix(1.0, 1.8, s2) + tilt * 1.4 + t * 0.18 + P_hueShift / 360.0;

  float sat = clamp(P_saturation, 0.0, 1.0);
  float env = smoothstep(-0.5, 0.5, dot(n.xy, vec2(0.6, 0.8)) * 3.0 + dot(pd, vec2(-0.5, 0.9)) * 1.2);
  vec3 silver = vec3(0.72, 0.73, 0.76) * mix(1.0, 0.3 + 0.75 * env, s1);
  float k = mix(1.0, 1.8, s1);
  float w = mix(1.0, 0.55, s1) * mix(1.0, 0.62, s2);
  float u = fract(hue * k + 0.5) - 0.5;
  float inBand = 1.0 - smoothstep(0.3 * w, 0.5 * w, abs(u));
  float bandHue = mix(0.0, 0.6667, s1) + u / w * mix(1.0, 0.6667, s1);
  vec3 spectral = pow(m_rainbow(bandHue), vec3(mix(1.0, 2.4, s2))) * mix(1.0, 1.25, s2);
  float spectralAmt = sat * mix(0.85, inBand * mix(0.85, 1.0, s2), s1);
  vec3 tint = mix(silver, spectral, spectralAmt);

  float rough = clamp(P_roughness, 0.0, 1.0);
  vec3 H = normalize(m_L + vec3(0.0, 0.0, -1.0));
  float ndl = clamp(dot(n, m_L) * 0.5 + 0.5, 0.0, 1.0);
  float ndh = clamp(dot(n, H), 0.0, 1.0);
  float sheen = pow(ndh, 7.0) * 0.45 * (1.0 - rough * 0.35);
  float specCore = pow(ndh, mix(42.0, 12.0, rough)) * 0.85 * (1.0 - rough * 0.55);
  vec3 spec = tint * sheen + mix(tint, vec3(1.0), 0.6) * specCore;

  vec2 fq = pd * 190.0;
  float flakeN = m_noise(fq);
  float flakePhase = m_noise(fq + vec2(47.3, -31.1));
  float twinkle = sin(t * 2.2 + flakePhase * 12.6) * 0.5 + 0.5;
  float flakeMask = smoothstep(0.52, 0.62, flakeN * 0.75 + twinkle * 0.3) * clamp(P_sparkle, 0.0, 1.0);
  vec3 flake = m_rainbow(hue + 0.33 + flakePhase * 0.5) * (0.85 + twinkle * 0.55) * (ndl * 0.6 + 0.7);

  float grain = m_noise(pd * 420.0);
  float grainMul = 1.0 + grain * rough * 0.28;

  vec3 foil = tint * (ndl * 0.5 + 0.62) + spec;
  foil = mix(foil, flake, flakeMask) * grainMul;
  return vec4(toDisplay(clamp(foil, 0.0, 1.0)), 1.0);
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

export const FRAG_VOXEL = `#version 300 es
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
#define C_colorA uMatC[0]
#define C_colorB uMatC[1]
#define P_palette uMatP[0].x
#define P_size uMatP[0].y
#define P_height uMatP[0].z
#define P_bevel uMatP[0].w
#define P_tilt uMatP[1].x
#define P_lightAngle uMatP[1].y
#define P_shadows uMatP[1].z
#define P_seams uMatP[1].w
#define P_jitter uMatP[2].x
#define P_gloss uMatP[2].y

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


uint m_hash(uvec3 v) {
  uint h = v.x * 0x8da6b343u ^ v.y * 0xd8163841u ^ v.z * 0xcb1ab31fu;
  h ^= h >> 16u;
  h *= 0x7feb352du;
  h ^= h >> 15u;
  h *= 0x846ca68bu;
  h ^= h >> 16u;
  return h;
}

vec3 m_toLab(vec3 c) {
  vec3 lms = vec3(
    dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
    dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
    dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005))
  );
  lms = pow(max(lms, 0.0), vec3(1.0 / 3.0));
  return vec3(
    dot(lms, vec3(0.2104542553, 0.793617785, -0.0040720468)),
    dot(lms, vec3(1.9779984951, -2.428592205, 0.4505937099)),
    dot(lms, vec3(0.0259040371, 0.7827717662, -0.808675766))
  );
}

vec3 m_fromLab(vec3 l) {
  vec3 lms = vec3(
    l.x + 0.3963377774 * l.y + 0.2158037573 * l.z,
    l.x - 0.1055613458 * l.y - 0.0638541728 * l.z,
    l.x - 0.0894841775 * l.y - 1.291485548 * l.z
  );
  lms = lms * lms * lms;
  return vec3(
    dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
    dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
    dot(lms, vec3(-0.0041960863, -0.7034186147, 1.707614701))
  );
}

float m_column(vec2 cell, float v, float layers, float width) {
  float d = shapeAt(cell * v);
  if (d > -0.02 * v) return 0.0;
  float x = clamp(-d / width, 0.0, 1.0);
  float dome = sqrt(max(1.0 - (1.0 - x) * (1.0 - x), 0.0));
  return (floor(layers * dome + 0.5) + 1.0) * v;
}

struct m_Hit {
  float z;
  float axis;
  float prev;
  float h;
  vec2 cell;
  vec2 stp;
};

m_Hit m_trace(vec2 p, vec2 e, float top, float v, float layers, float width) {
  vec2 a = (p + e * top) / v + 0.5;
  vec2 dir = p / v + 0.5 - a;
  vec2 cell = floor(a);
  vec2 stp = vec2(dir.x < 0.0 ? -1.0 : 1.0, dir.y < 0.0 ? -1.0 : 1.0);
  vec2 inv = 1.0 / max(abs(dir), vec2(1e-6));
  vec2 tMax = vec2(
    (stp.x > 0.0 ? cell.x + 1.0 - a.x : a.x - cell.x) * inv.x,
    (stp.y > 0.0 ? cell.y + 1.0 - a.y : a.y - cell.y) * inv.y
  );
  float sIn = 0.0;
  float axis = -1.0;
  float prev = 0.0;
  m_Hit hit = m_Hit(-1.0, -1.0, 0.0, 0.0, cell, stp);
  for (int i = 0; i < 24; i++) {
    float sOut = min(min(tMax.x, tMax.y), 1.0);
    float h = m_column(cell, v, layers, width);
    float zIn = top * (1.0 - sIn);
    if (h > 0.0 && h >= top * (1.0 - sOut)) {
      bool side = h >= zIn;
      hit = m_Hit(side ? zIn : h, side ? axis : -1.0, prev, h, cell, stp);
      break;
    }
    if (sOut >= 1.0) break;
    prev = h;
    if (tMax.x < tMax.y) {
      cell.x += stp.x;
      sIn = tMax.x;
      tMax.x += inv.x;
      axis = 0.0;
    } else {
      cell.y += stp.y;
      sIn = tMax.y;
      tMax.y += inv.y;
      axis = 1.0;
    }
  }
  return hit;
}

vec3 m_shade(m_Hit hit, vec2 p, vec2 e, float v, float layers, float width, float px) {
  vec2 hp = p + e * hit.z;
  vec2 cc = hit.cell * v;
  float half_ = v * 0.5;
  float level = hit.axis < 0.0 ? hit.h / v - 1.0 : floor(hit.z / v - 1e-4);
  vec3 l = vec3(hp - cc, hit.z - (level + 0.5) * v);
  vec3 faceN = hit.axis < 0.0 ? vec3(0.0, 0.0, 1.0) : (hit.axis < 0.5 ? vec3(-hit.stp.x, 0.0, 0.0) : vec3(0.0, -hit.stp.y, 0.0));
  vec3 tangent = 1.0 - abs(faceN);
  vec3 al = abs(l) * tangent;
  float edge = clamp(max(max(al.x, al.y), al.z) / half_, 0.0, 1.0);
  float rEff = max(half_ * 0.12, px * 0.9);
  vec3 n = normalize(faceN * rEff + sign(l) * max(abs(l) - (half_ - rEff), 0.0) * tangent);

  float az = radians(P_lightAngle);
  float el = radians(42.0);
  vec3 L = normalize(vec3(cos(az) * cos(el), sin(az) * cos(el), sin(el)));
  vec3 V = normalize(vec3(e, 1.0));

  float shadow = 1.0;
  if (P_shadows > 0.001 && dot(n, L) > -0.12) {
    shadow = 0.0;
    vec2 ld = normalize(vec2(cos(az), sin(az)));
    float rise = tan(el);
    for (int k = 1; k <= 3; k++) {
      float dist = float(k) * 0.75 * v;
      vec2 pk = hp + ld * dist + faceN.xy * v * 0.05;
      float hk = m_column(floor(pk / v + 0.5), v, layers, width);
      shadow = max(shadow, smoothstep(0.0, v * 0.35, hk - (hit.z + dist * rise)));
    }
  }

  uint hsh = m_hash(uvec3(uvec2(ivec2(hit.cell + 4096.0)), uint(level + 1.0)));
  float rnd = float(hsh & 65535u) / 65535.0;
  vec3 ca = toLinear(C_colorA.rgb);
  vec3 cb = toLinear(C_colorB.rgb);
  float pt = 0.0;
  if (P_palette > 0.5 && P_palette < 1.5) pt = clamp(0.5 + cc.y / 1.8, 0.0, 1.0);
  if (P_palette > 1.5 && P_palette < 2.5) pt = 1.0 - (level + 0.5) / (layers + 1.0);
  if (P_palette > 2.5 && P_palette < 3.5) pt = rnd;
  if (P_palette > 3.5) pt = 1.0 - smoothstep(0.35, 0.75, n.z);
  vec3 base = P_palette < 0.5 ? ca : m_fromLab(mix(m_toLab(ca), m_toLab(cb), pt));
  vec3 albedo = base * (1.0 + (rnd - 0.5) * P_jitter * 0.6);

  float ao = hit.axis >= 0.0 ? mix(0.55, 1.0, smoothstep(0.0, v * 0.8, hit.z - hit.prev)) : 1.0;
  float ndl = clamp((dot(n, L) + 0.12) / 1.12, 0.0, 1.0);
  float lit = 1.0 - shadow * P_shadows;
  vec3 key = vec3(1.0, 0.89, 0.74) * 1.1;
  vec3 sky = vec3(0.35, 0.45, 0.68);
  vec3 ambient = mix(sky * 0.35, sky, clamp(-n.y, 0.0, 1.0)) * 0.55 * ao;
  float shin = exp2(mix(3.0, 7.5, P_gloss));
  float lobe = pow(clamp(dot(n, normalize(L + V)), 0.0, 1.0), shin) * mix(0.2, 1.4, P_gloss);
  float rim = 0.02 + pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0) * P_gloss * 0.5;
  float sw = 0.04 + P_seams * 0.12;
  float fw = px / half_;
  float seam = smoothstep(1.0 - sw - fw, 1.0 - sw + fw, edge) * sw / max(sw, fw);
  vec3 rgb = albedo * (key * ndl * lit + ambient) + key * lobe * 0.6 * lit + sky * rim * 0.3 * ao;
  return rgb * (1.0 - P_seams * 0.75 * seam);
}

vec4 material(Surface s) {
  float v = P_size;
  float layers = clamp(floor(P_height / v + 0.5), 0.0, 16.0);
  float width = max(P_bevel, v);
  float top = (layers + 1.0) * v + 1e-4;
  vec2 e = vec2(0.70710678) * P_tilt;
  if (s.d > top * P_tilt + v) return vec4(0.0);
  vec2 off = vec2(0.25, -0.25) * s.px;
  m_Hit h1 = m_trace(s.p + off, e, top, v, layers, width);
  m_Hit h2 = m_trace(s.p - off, e, top, v, layers, width);
  float w1 = h1.z >= 0.0 ? 1.0 : 0.0;
  float w2 = h2.z >= 0.0 ? 1.0 : 0.0;
  if (w1 + w2 < 0.5) return vec4(0.0);
  vec3 c1 = w1 > 0.5 ? m_shade(h1, s.p + off, e, v, layers, width, s.px) : vec3(0.0);
  bool same = w1 > 0.5 && h1.axis == h2.axis && all(equal(h1.cell, h2.cell)) && abs(h1.z - h2.z) < v * 0.5;
  vec3 c2 = w2 > 0.5 ? (same ? c1 : m_shade(h2, s.p - off, e, v, layers, width, s.px)) : vec3(0.0);
  vec3 rgb = (c1 * w1 + c2 * w2) / (w1 + w2);
  return vec4(toDisplay(clamp(rgb, 0.0, 1.0)), (w1 + w2) * 0.5);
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

export const FRAG_MESH = `#version 300 es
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
#define C_colors(k) uMatC[0 + (k)]
#define N_colors uMatP[0].x
#define P_blend uMatP[0].y
#define P_detail uMatP[0].z
#define P_scale uMatP[0].w
#define P_speed uMatP[1].x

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


vec3 m_lin(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}

vec3 m_srgb(vec3 c) {
  c = max(c, 0.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));
}

vec4 m_stop(int k) {
  vec4 c = C_colors(k);
  return vec4(m_lin(c.rgb), c.a);
}

vec4 m_ramp(float t) {
  float n = clamp(N_colors, 1.0, 6.0);
  float x = clamp(t, 0.0, 1.0) * max(n - 1.0, 0.0);
  int i = int(min(floor(x), max(n - 2.0, 0.0)));
  float f = clamp(x - float(i), 0.0, 1.0);
  vec4 a = m_stop(i);
  vec4 b = m_stop(min(i + 1, int(n) - 1));
  float wa = a.a * (1.0 - f);
  float wb = b.a * f;
  float w = wa + wb;
  return vec4((a.rgb * wa + b.rgb * wb) / max(w, 0.001), w);
}

float m_flow(vec2 uv, float detail, float t) {
  float f1 = detail;
  vec2 d1 = vec2(
    uv.x + (sin(uv.y * (f1 * 1.7) + t * 0.8) * 0.12 + cos(uv.x * (f1 * 0.9) - t * 0.5) * 0.05),
    uv.y + (cos(uv.x * (f1 * 1.3) - t * 0.6) * 0.12 + sin(uv.y * (f1 * 1.1) + t * 0.7) * 0.05)
  );
  float p1 = sin(d1.x * (f1 * 2.1) + d1.y * (f1 * 1.8) + t * 0.4);
  float f2 = detail * 2.1;
  vec2 d2 = vec2(
    d1.x + (cos(d1.y * (f2 * 2.7) - t * 0.45) * 0.07 + sin(d1.x * (f2 * 1.9) + t * 0.6) * 0.04),
    d1.y + (sin(d1.x * (f2 * 2.3) + t * 0.65) * 0.07 + cos(d1.y * (f2 * 1.6) - t * 0.4) * 0.04)
  );
  float p2 = cos(d2.x * (f2 * 1.4) - d2.y * (f2 * 1.9) + t * 0.35);
  float f3 = detail * 3.7;
  vec2 d3 = vec2(
    d2.x + (sin(d2.y * (f3 * 1.8) + t * 0.85) * 0.04 + cos(d2.x * (f3 * 1.3) - t * 0.55) * 0.025 + sin((d2.x + d2.y) * (f3 * 0.7) + t * 0.9) * 0.02),
    d2.y + (cos(d2.x * (f3 * 1.6) - t * 0.75) * 0.04 + sin(d2.y * (f3 * 1.1) + t * 0.5) * 0.025 + cos((d2.x + d2.y) * (f3 * 0.8) - t * 0.95) * 0.02)
  );
  float p3 = sin(d3.x * (f3 * 1.1) + d3.y * (f3 * 1.5) - t * 0.55);
  return p1 * 0.45 + p2 * 0.35 + p3 * 0.2;
}

vec4 fill(vec2 p, float time) {
  vec2 uv = 0.5 + p * 0.82 / max(P_scale, 0.05);
  float t = time * P_speed;
  float pattern = m_flow(uv, P_detail, t);
  float k = smoothstep(0.3, 0.7, pattern * 0.5 + 0.5 + (P_blend - 50.0) * 0.006);
  vec4 c = m_ramp(k) * (sin(t * 2.5 + pattern * 8.0) * 0.015 + 1.0);
  return vec4(m_srgb(clamp(c.rgb, 0.0, 1.0)), clamp(c.a, 0.0, 1.0));
}


vec3 bevelNormal(vec2 p, out vec2 shift) {
  vec4 sf = texture(uSurf, p * uFieldScale + 0.5);
  float q = 1.0 - clamp(sf.x, 0.0, 1.0);
  float slope = q / max(sqrt(max(1.0 - q * q, 0.0)), 0.12);
  shift = -sf.yz * q * 0.24;
  return normalize(vec3(-sf.yz * slope * 0.4, 1.0));
}

vec3 dither(vec2 f) {
  float a = fract(52.9829189 * fract(dot(f, vec2(0.06711056, 0.00583715))));
  float b = fract(52.9829189 * fract(dot(f + vec2(17.0, 31.0), vec2(0.06711056, 0.00583715))));
  return vec3((a + b - 1.0) / 255.0);
}

float bevelLight(vec3 N) {
  vec3 L = normalize(vec3(-0.4384, -0.4384, 0.78));
  float diffuse = max(dot(N, L), 0.0) / L.z;
  float occlusion = mix(1.0, 0.78, 1.0 - N.z);
  return mix(1.0, diffuse * occlusion, 0.25);
}

void main() {

  float unit = min(uResolution.x, uResolution.y) * 0.5;
  vec2 frag = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 p = (frag - uResolution * 0.5) / unit;
  float px = 1.0 / unit;
  float bw = max(0.2, px);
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

  vec4 fc;
  vec2 shift;
  vec3 N = bevelNormal(p, shift);
  fc = fill(p + shift, uTime);
  fc.rgb = clamp(fc.rgb * bevelLight(N) + dither(gl_FragCoord.xy), 0.0, 1.0);
  float a = clamp(fc.a * s.cov, 0.0, 1.0);
  outColor = vec4(clamp(fc.rgb, 0.0, 1.0) * a, a);
}
`;
