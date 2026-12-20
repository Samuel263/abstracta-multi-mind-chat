import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Capa WebGL de la galaxia: el logo de cristal (extruido, con bordes redondeados y
 * rotación 3D real) y las esferas de las IAs (con el logo impreso en una cara).
 * Las órbitas, partículas y la conexión se siguen dibujando en 2D en galaxy-hero.tsx.
 */

export interface LogoSpec {
  path: string;
  /** Centro del dibujo dentro de su caja (coordenadas del path). */
  cx: number;
  cy: number;
}

export interface SphereItem {
  key: string;
  img: HTMLImageElement | null;
  dot: boolean;
  /** Posición en px de pantalla (origen arriba a la izquierda). */
  x: number;
  y: number;
  /** Profundidad: positivo = más cerca de la cámara. */
  z: number;
  /** Radio en px. */
  r: number;
  alpha: number;
  yaw: number;
  pitch: number;
}

export interface Frame3D {
  w: number;
  h: number;
  zoom: number;
  focusX: number;
  focusY: number;
  /** k = px por unidad del path; null = logo oculto. */
  logo: { k: number; yaw: number; pitch: number } | null;
  items: SphereItem[];
}

export interface Galaxy3D {
  setSize(w: number, h: number, dpr: number): void;
  render(frame: Frame3D): void;
  dispose(): void;
}

const TEX_W = 1024;
const TEX_H = 512;
/** Tamaño del logo impreso, en px de la textura equirectangular (cara hacia +z). */
const PRINT = 196;

interface SphereEntry {
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial;
  tex: THREE.CanvasTexture | null;
  ctx: CanvasRenderingContext2D | null;
  painted: boolean;
}

function paintSphere(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null) {
  const g = ctx.createLinearGradient(0, 0, 0, TEX_H);
  g.addColorStop(0, "#fbfcff");
  g.addColorStop(1, "#d3daf0");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TEX_W, TEX_H);
  if (img) {
    // u = 0.25 es la cara que mira a la cámara (+z) en SphereGeometry.
    ctx.drawImage(img, TEX_W * 0.25 - PRINT / 2, TEX_H / 2 - PRINT / 2, PRINT, PRINT);
  }
}

/** Remuestrea un contorno cerrado a paso uniforme y lo suaviza (quita rebabas y cúspides). */
function smoothLoop(pts: THREE.Vector2[], step = 9, passes = 7): THREE.Vector2[] {
  const n0 = pts.length;
  if (n0 < 4) return pts;
  const seg: number[] = [0];
  for (let i = 1; i <= n0; i++) seg.push(seg[i - 1]! + pts[i % n0]!.distanceTo(pts[i - 1]!));
  const total = seg[n0]!;
  const n = Math.max(16, Math.round(total / step));
  let out: THREE.Vector2[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = (i / n) * total;
    while (j < n0 - 1 && seg[j + 1]! < d) j++;
    const span = seg[j + 1]! - seg[j]! || 1;
    out.push(pts[j]!.clone().lerp(pts[(j + 1) % n0]!, (d - seg[j]!) / span));
  }
  for (let k = 0; k < passes; k++) {
    out = out.map((p, i) => {
      const a = out[(i + n - 1) % n]!;
      const b = out[(i + 1) % n]!;
      return new THREE.Vector2(
        a.x * 0.25 + p.x * 0.5 + b.x * 0.25,
        a.y * 0.25 + p.y * 0.5 + b.y * 0.25,
      );
    });
  }
  return out;
}

export function createGalaxy3D(canvas: HTMLCanvasElement, logo: LogoSpec): Galaxy3D {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envRT = pmrem.fromScene(room, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.15;

  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-320, 420, 800);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xb9c8ff, 0.8);
  rim.position.set(420, -200, 500);
  scene.add(rim);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4000);
  camera.position.set(0, 0, 1500);

  // --- logo de cristal ----------------------------------------------------------
  const loader = new SVGLoader();
  const parsed = loader.parse(
    `<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${logo.path}"/></svg>`,
  );
  const shapes = parsed.paths
    .flatMap((p) => p.toShapes())
    .map((sh) => {
      const clean = new THREE.Shape(smoothLoop(sh.getPoints(24)));
      for (const hole of sh.holes) clean.holes.push(new THREE.Path(smoothLoop(hole.getPoints(24))));
      return clean;
    });
  const DEPTH = 150;
  const BEVEL = 58;
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth: DEPTH,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    // El contorno exterior se mantiene igual que el logo plano; el bisel entra hacia dentro.
    bevelOffset: -BEVEL,
    bevelSegments: 12,
    curveSegments: 24,
  });
  // Degradado turquesa → azul → violeta (como el logo original) en colores de vértice.
  {
    const pos = geo.getAttribute("position");
    const col = new Float32Array(pos.count * 3);
    const stops = [
      new THREE.Color("#7fe6ff"),
      new THREE.Color("#7aa2ff"),
      new THREE.Color("#c39bff"),
    ];
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const t = Math.min(1, Math.max(0, (pos.getX(i) / 1728 + pos.getY(i) / 1498) / 2));
      if (t < 0.5) tmp.copy(stops[0]!).lerp(stops[1]!, t / 0.5);
      else tmp.copy(stops[1]!).lerp(stops[2]!, (t - 0.5) / 0.5);
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    metalness: 0,
    roughness: 0.05,
    transmission: 1,
    thickness: 200,
    ior: 1.5,
    dispersion: 0.35,
    attenuationColor: new THREE.Color("#a9c0ff"),
    attenuationDistance: 38,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    specularIntensity: 1,
    envMapIntensity: 2,
    side: THREE.DoubleSide,
  });
  const logoMesh = new THREE.Mesh(geo, glass);
  // El path está en coordenadas SVG (y hacia abajo): se voltea y se centra.
  logoMesh.scale.set(1, -1, 1);
  logoMesh.position.set(-logo.cx, logo.cy, -DEPTH / 2);
  const logoGroup = new THREE.Group();
  logoGroup.rotation.order = "YXZ";
  logoGroup.add(logoMesh);
  scene.add(logoGroup);

  // --- esferas ------------------------------------------------------------------
  const sphereGeo = new THREE.SphereGeometry(1, 56, 40);
  const entries = new Map<string, SphereEntry>();
  const getEntry = (it: SphereItem): SphereEntry => {
    let e = entries.get(it.key);
    if (e) return e;
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: it.dot ? 0.4 : 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.42,
      transparent: true,
    });
    let tex: THREE.CanvasTexture | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    if (!it.dot) {
      const cv = document.createElement("canvas");
      cv.width = TEX_W;
      cv.height = TEX_H;
      ctx = cv.getContext("2d");
      if (ctx) {
        paintSphere(ctx, null);
        tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        mat.map = tex;
      }
    } else {
      mat.color.set("#e9eeff");
    }
    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.rotation.order = "YXZ";
    scene.add(mesh);
    e = { mesh, mat, tex, ctx, painted: it.dot };
    entries.set(it.key, e);
    return e;
  };

  let cw = 1;
  let ch = 1;
  return {
    setSize(w, h, dpr) {
      cw = w;
      ch = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
    },
    render(f) {
      // Zoom alrededor de un punto de enfoque (igual que el zoom del canvas 2D).
      const z = f.zoom;
      const fx = f.focusX - f.w / 2;
      const fy = f.h / 2 - f.focusY;
      camera.zoom = z;
      camera.position.set(fx * (1 - 1 / z), fy * (1 - 1 / z), 1500);
      camera.updateProjectionMatrix();

      if (f.logo) {
        logoGroup.visible = true;
        logoGroup.scale.setScalar(f.logo.k);
        logoGroup.rotation.set(f.logo.pitch, f.logo.yaw, 0);
      } else logoGroup.visible = false;

      const used = new Set<string>();
      for (const it of f.items) {
        const e = getEntry(it);
        used.add(it.key);
        if (!e.painted && e.ctx && e.tex && it.img && it.img.complete && it.img.naturalWidth) {
          paintSphere(e.ctx, it.img);
          e.tex.needsUpdate = true;
          e.painted = true;
        }
        e.mesh.visible = true;
        e.mesh.position.set(it.x - cw / 2, ch / 2 - it.y, it.z);
        e.mesh.scale.setScalar(it.r);
        e.mesh.rotation.set(it.pitch, it.yaw, 0);
        e.mat.opacity = it.alpha;
      }
      for (const [k, e] of entries) if (!used.has(k)) e.mesh.visible = false;

      renderer.render(scene, camera);
    },
    dispose() {
      geo.dispose();
      glass.dispose();
      sphereGeo.dispose();
      for (const e of entries.values()) {
        e.mat.dispose();
        e.tex?.dispose();
      }
      entries.clear();
      envRT.dispose();
      pmrem.dispose();
      room.dispose();
      renderer.dispose();
    },
  };
}
