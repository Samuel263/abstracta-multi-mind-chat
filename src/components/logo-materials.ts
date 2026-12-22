/**
 * Logo principal de la pantalla "New Conversation": un solo canvas WebGL2 con varios materiales
 * animados. Cada vez que se abre una conversación nueva se elige uno al azar (distinto del anterior).
 *
 * Los materiales de silueta (calor, remolino, nebulosa, hielo, vóxeles, malla)
 * son adaptaciones de Paper Shaders (Apache-2.0) y Shaders.com (MIT); el metal líquido es el
 * material original de la app, portado a GLSL ES 3.00.
 */
import { preloadLogoField } from "./logo-shader";
import { inflate } from "./logo-surface";
import {
  FRAG_HEAT,
  FRAG_ICE,
  FRAG_MESH,
  FRAG_NEBULA,
  FRAG_SWIRL,
  FRAG_VOXEL,
} from "./logo-materials-shaders";

type Field = Awaited<ReturnType<typeof preloadLogoField>>;
type Rand = () => number;

const VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

/** Metal líquido (material original), portado de WebGL1 a GLSL ES 3.00. */
const FRAG_METAL = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uT;
uniform vec2 uPx;
uniform float uTime;
uniform vec2 uMouse;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float hg(vec2 uv){vec4 t=texture(uT,uv);return t.g*.22+t.b*.6+t.a*1.2;}
void main(){
 vec4 t=texture(uT,vUv);float m=t.r;if(m<.003){outColor=vec4(0.);return;}
 float T=uTime;vec2 e=uPx*1.7;
 float hx=hg(vUv+vec2(e.x,0.))-hg(vUv-vec2(e.x,0.));float hy=hg(vUv+vec2(0.,e.y))-hg(vUv-vec2(0.,e.y));
 vec3 n=normalize(vec3(-hx*5.,-hy*5.,1.));
 vec2 q=vUv*vec2(1.,.867)*2.6;
 vec2 w=vec2(fbm(q+vec2(T*.07,-T*.05)),fbm(q+vec2(-T*.06,T*.08)+9.2))-.5;
 n.xy+=w*.5;n=normalize(n);
 vec2 p=(vUv-.5)*1.7+n.xy*1.05+uMouse*.22+vec2(T*.04,T*.025);
 float ph=p.x*1.3+p.y*.8+.8*sin(p.y*2.0+T*.55)+.5*sin(p.x*2.6-T*.4)+.22*sin((p.x-p.y)*3.6+T*.7);
 float steep=clamp(length(n.xy)*2.0,0.,1.);
 vec3 off=vec3(0.,.11,.22)*(.4+steep*1.0);
 vec3 s=.5+.5*sin(vec3(ph*3.0)+off*3.0);s=smoothstep(vec3(.22),vec3(.78),s);
 vec3 col=mix(vec3(.05,.055,.075),vec3(.98,.985,1.),s);
 vec3 L=normalize(vec3(-.45+uMouse.x*.35,.55-uMouse.y*.35,.75));
 float spec=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),64.);
 float fres=pow(1.-n.z,1.8);
 col+=spec*.6+fres*.45;col*=vec3(.94,.97,1.04);
 outColor=vec4(col*m,m);}`;

const toRgba = (value: string): [number, number, number, number] => {
  const hex = String(value || "#ffffff").replace("#", "");
  const full =
    hex.length <= 4
      ? hex
          .split("")
          .map((c) => c + c)
          .join("")
      : hex;
  const ch = (i: number) => parseInt(full.slice(i, i + 2), 16) / 255;
  return [ch(0), ch(2), ch(4), full.length >= 8 ? ch(6) : 1];
};

interface Packed {
  floats: Float32Array;
  palette: Float32Array;
}
/** Empaqueta números (uMatP) y colores (uMatC) tal como los esperan los shaders. */
const pack = (nums: number[], colors: Array<[string, number]> = []): Packed => {
  const floats = new Float32Array(32);
  const palette = new Float32Array(64);
  nums.forEach((v, i) => (floats[i] = Number(v) || 0));
  for (const [value, slot] of colors) palette.set(toRgba(value), slot * 4);
  return { floats, palette };
};
const ramp = (list: string[], nums: number[], extra: Array<[string, number]> = []): Packed =>
  pack([list.length, ...nums], [...list.map((c, i): [string, number] => [c, i]), ...extra]);

interface Spec {
  name: string;
  frag: string;
  /** Primer componente de uSurface (ancho del bisel). */
  surface: number;
  /** Necesita la textura de superficie inflada (uSurf). */
  surf?: boolean;
  make: (r: Rand) => Packed;
}

const SPECS: Spec[] = [
  {
    name: "heat",
    frag: FRAG_HEAT,
    surface: 0.04,
    make: () =>
      ramp(
        ["#11206a", "#1f3ba2", "#2f63e7", "#6bd7ff", "#ffe679", "#ff991e", "#ff4c00"],
        [0.5, 0, 0.5, 0, 0, 1],
        [["#000000", 10]],
      ),
  },
  {
    name: "swirl",
    frag: FRAG_SWIRL,
    surface: 0.04,
    make: () => ramp(["#333333", "#e7e6df"], [1, 0, 0.8, 0.6, 0, 0, 0.8, 1], [["#fafaf5", 6]]),
  },
  {
    name: "nebula",
    frag: FRAG_NEBULA,
    surface: 0.7,
    make: (r) =>
      pack(
        [1, 0.3, 0.55, 0.6, 0.45, 0.07, 1, 0.7, Math.floor(r() * 100), 0.3],
        [
          ["#ff5e7a", 0],
          ["#3a5bdb", 1],
          ["#ffd9b0", 2],
        ],
      ),
  },
  {
    name: "ice",
    frag: FRAG_ICE,
    surface: 0.3,
    surf: true,
    // Escarcha: mismos tonos que el hielo del composer (más azulados en tema claro para que contraste).
    make: () => {
      const light = document.documentElement.getAttribute("data-theme") === "light";
      return pack(
        [],
        light ? [["#cfe4fa", 0], ["#24466f", 1]] : [["#f7fbff", 0], ["#3b5880", 1]],
      );
    },
  },
  {
    name: "voxel",
    frag: FRAG_VOXEL,
    surface: 0.05,
    make: () =>
      pack(
        [1, 0.075, 0.3, 0.6, 0.35, 225, 0.85, 0.2, 0.25, 0.35],
        [
          ["#6ea8ff", 0],
          ["#1d2b4f", 1],
        ],
      ),
  },
  {
    name: "mesh",
    frag: FRAG_MESH,
    surface: 0.2,
    surf: true,
    make: () => ramp(["#1275d8", "#e19136"], [50, 1, 1, 1]),
  },
];

interface Prog {
  program: WebGLProgram;
  loc: (name: string) => WebGLUniformLocation | null;
}

export interface HomeLogo {
  /**
   * Elige al azar otro material (distinto del actual) entre los que ya están listos.
   * Con `preferred` usa siempre ese; mientras se compila, `current` queda vacío.
   */
  shuffle(preferred?: string): string;
  readonly current: string;
  /** Posición del puntero (-1..1) para el brillo del metal. */
  setPointer(x: number, y: number): void;
  render(timeSec: number): void;
  dispose(): void;
}

const svgFor = (d: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1728" height="1498" viewBox="-60 -60 1728 1498"><path fill="#000" fill-rule="evenodd" d="${d}"/></svg>`,
  )}`;

/** Textura del metal: R = silueta, G/B/A = alturas suavizadas (relieve). */
function buildMetalRelief(d: string): { data: Uint8Array; w: number; h: number } | null {
  const W = 512;
  const H = Math.round((W * 1498) / 1728);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) return null;
  x.setTransform(W / 1728, 0, 0, H / 1498, (60 * W) / 1728, (60 * H) / 1498);
  x.fill(new Path2D(d), "evenodd");
  const px = x.getImageData(0, 0, W, H).data;
  const m = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) m[i] = px[i * 4 + 3]! / 255;
  const box = (src: Float32Array, r: number) => {
    const tmp = new Float32Array(W * H);
    const out = new Float32Array(W * H);
    const k = 1 / (2 * r + 1);
    for (let Y = 0; Y < H; Y++) {
      const o = Y * W;
      let s = 0;
      for (let i = -r; i <= r; i++) s += src[o + Math.min(W - 1, Math.max(0, i))]!;
      for (let X = 0; X < W; X++) {
        tmp[o + X] = s * k;
        s += src[o + Math.min(W - 1, X + r + 1)]! - src[o + Math.max(0, X - r)]!;
      }
    }
    for (let X = 0; X < W; X++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += tmp[Math.min(H - 1, Math.max(0, i)) * W + X]!;
      for (let Y = 0; Y < H; Y++) {
        out[Y * W + X] = s * k;
        s += tmp[Math.min(H - 1, Y + r + 1) * W + X]! - tmp[Math.max(0, Y - r) * W + X]!;
      }
    }
    return out;
  };
  const gs = (src: Float32Array, r: number) => box(box(box(src, r), r), r);
  const b1 = gs(m, 3);
  const b2 = gs(m, 10);
  const b3 = gs(m, 26);
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    data[i * 4] = Math.round(m[i]! * 255);
    data[i * 4 + 1] = Math.round(b1[i]! * 255);
    data[i * 4 + 2] = Math.round(b2[i]! * 255);
    data[i * 4 + 3] = Math.round(b3[i]! * 255);
  }
  return { data, w: W, h: H };
}

const idle = (fn: () => void): number =>
  typeof window.requestIdleCallback === "function"
    ? window.requestIdleCallback(fn, { timeout: 2500 })
    : window.setTimeout(fn, 80);
const cancelIdle = (id: number) =>
  typeof window.cancelIdleCallback === "function"
    ? window.cancelIdleCallback(id)
    : window.clearTimeout(id);

/**
 * Crea el logo animado sobre `canvas` (que ya debe tener su tamaño final en píxeles).
 * `pathD` es el trazo del logo en el sistema de coordenadas -60 -60 1728 1498.
 * Devuelve null si no hay WebGL2.
 */
export function createHomeLogo(canvas: HTMLCanvasElement, pathD: string): HomeLogo | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
  });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn("logo-materials:", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, VERTEX);
  if (!vs) return null;
  const link = (frag: string): Prog | null => {
    const fs = compile(gl.FRAGMENT_SHADER, frag);
    const program = gl.createProgram();
    if (!fs || !program) return null;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, "aPosition");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn("logo-materials:", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }
    return { program, loc: (n) => gl.getUniformLocation(program, n) };
  };

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const sampler = (tex: WebGLTexture | null) => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  // --- metal líquido: listo desde el primer cuadro ----------------------------------
  const metalProg = link(FRAG_METAL);
  const relief = metalProg ? buildMetalRelief(pathD) : null;
  const metalTex = gl.createTexture();
  if (metalProg && relief) {
    gl.bindTexture(gl.TEXTURE_2D, metalTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      relief.w,
      relief.h,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      relief.data,
    );
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    sampler(metalTex);
  }

  const ready = new Set<string>();
  const progs = new Map<string, Prog>();
  if (metalProg && relief) {
    progs.set("metal", metalProg);
    ready.add("metal");
  }

  // --- materiales de silueta: se preparan en segundo plano --------------------------
  const fieldTex = gl.createTexture();
  const surfTex = gl.createTexture();
  let field: Field | null = null;
  let surfReady = false;
  let alive = true;
  const timers: number[] = [];

  const prepare = (queue: Spec[]) => {
    const spec = queue.shift();
    if (!spec || !alive) return;
    timers.push(
      idle(() => {
        if (!alive) return;
        if (spec.surf && !surfReady && field) {
          try {
            const out = inflate(field, 0.4);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, surfTex);
            gl.texImage2D(
              gl.TEXTURE_2D,
              0,
              gl.RGBA16F,
              field.width,
              field.height,
              0,
              gl.RGBA,
              gl.FLOAT,
              out,
            );
            sampler(surfTex);
            gl.activeTexture(gl.TEXTURE0);
            surfReady = true;
          } catch (error) {
            console.warn("logo-materials:", error);
          }
        }
        const prog = spec.surf && !surfReady ? null : link(spec.frag);
        if (prog) {
          progs.set(spec.name, prog);
          ready.add(spec.name);
          if (wanted === spec.name) select(spec.name);
        } else if (wanted === spec.name) {
          fallback();
        }
        prepare(queue);
      }),
    );
  };

  preloadLogoField(svgFor(pathD))
    .then((result) => {
      if (!alive) return;
      field = result;
      gl.bindTexture(gl.TEXTURE_2D, fieldTex);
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
      sampler(fieldTex);
      // El material pedido se compila primero.
      prepare([...SPECS].sort((a, b) => Number(b.name === wanted) - Number(a.name === wanted)));
    })
    .catch(() => {
      if (wanted) fallback();
    });

  const specs = new Map(SPECS.map((s) => [s.name, s]));
  let current = ready.has("metal") ? "metal" : "";
  let packed: Packed | null = null;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let wanted: string | null = null;
  const select = (name: string) => {
    current = name;
    packed = specs.get(name)?.make(Math.random) ?? null;
  };
  /** Si el material pedido no se puede crear, se muestra el metal. */
  const fallback = () => {
    wanted = null;
    if (ready.has("metal")) select("metal");
  };

  return {
    get current() {
      return current;
    },
    shuffle(preferred) {
      wanted = preferred ?? null;
      if (preferred) {
        if (ready.has(preferred)) select(preferred);
        else current = "";
        return current;
      }
      const options = [...ready].filter((n) => n !== current);
      if (options.length) {
        current = options[Math.floor(Math.random() * options.length)]!;
        packed = specs.get(current)?.make(Math.random) ?? null;
      }
      return current;
    },
    setPointer(x, y) {
      pointer.tx = x;
      pointer.ty = y;
    },
    render(timeSec) {
      const prog = progs.get(current);
      if (!prog) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }
      const width = canvas.width;
      const height = canvas.height;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog.program);
      if (current === "metal" && relief) {
        pointer.x += (pointer.tx - pointer.x) * 0.06;
        pointer.y += (pointer.ty - pointer.y) * 0.06;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, metalTex);
        gl.uniform1i(prog.loc("uT"), 0);
        gl.uniform2f(prog.loc("uPx"), 1 / relief.w, 1 / relief.h);
        gl.uniform1f(prog.loc("uTime"), timeSec);
        gl.uniform2f(prog.loc("uMouse"), pointer.x, pointer.y);
      } else {
        const spec = specs.get(current);
        if (!spec || !field) return;
        packed ??= spec.make(Math.random);
        const fieldUnit = Math.min(field.width, field.height) / 2;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, fieldTex);
        gl.uniform1i(prog.loc("uField"), 0);
        if (spec.surf) {
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, surfTex);
          gl.uniform1i(prog.loc("uSurf"), 1);
          gl.activeTexture(gl.TEXTURE0);
        }
        gl.uniform2f(prog.loc("uResolution"), width, height);
        gl.uniform2f(prog.loc("uFieldScale"), fieldUnit / field.width, fieldUnit / field.height);
        gl.uniform1f(prog.loc("uTime"), timeSec);
        gl.uniform4fv(prog.loc("uMatP"), packed.floats);
        gl.uniform4fv(prog.loc("uMatC"), packed.palette);
        gl.uniform4f(prog.loc("uSurface"), spec.surface, 0, 0, 0);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      alive = false;
      timers.forEach(cancelIdle);
      for (const p of progs.values()) gl.deleteProgram(p.program);
      gl.deleteTexture(metalTex);
      gl.deleteTexture(fieldTex);
      gl.deleteTexture(surfTex);
      gl.deleteBuffer(buffer);
    },
  };
}
