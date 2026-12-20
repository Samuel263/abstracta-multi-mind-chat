import * as THREE from "three";

/**
 * Capa WebGL de la galaxia: las esferas de las IAs, con el logo impreso de frente.
 * Sin luces, reflejos ni sombreado: el color de la textura es exactamente el que se ve.
 * El logo central (shader) y las órbitas se dibujan en otras capas (ver galaxy-hero.tsx).
 */

export interface SphereItem {
  key: string;
  img: HTMLImageElement | null;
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
const PRINT = 250;
/** Grosor (px) del filo gris que separa la esfera del fondo. */
const RIM = 1.4;
const RIM_COLOR = 0xcdd2dc;

interface SphereEntry {
  mesh: THREE.Mesh;
  rim: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  rimMat: THREE.MeshBasicMaterial;
  tex: THREE.CanvasTexture | null;
  painted: boolean;
}

function paintSphere(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, TEX_W, TEX_H);
  if (img) {
    // u = 0.25 es la cara que mira a la cámara (+z) en SphereGeometry.
    ctx.drawImage(img, TEX_W * 0.25 - PRINT / 2, TEX_H / 2 - PRINT / 2, PRINT, PRINT);
  }
}

/**
 * Lienzo de textura de cada logo, pintado una sola vez y compartido entre las dos capas WebGL
 * y entre aperturas de la ventana: así las esferas aparecen ya listas, sin rasterizar el SVG
 * ni repintar 1024x512 px en el primer cuadro.
 */
const paintCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function paintedFor(img: HTMLImageElement): HTMLCanvasElement | null {
  let cv = paintCache.get(img);
  if (!cv) {
    cv = document.createElement("canvas");
    cv.width = TEX_W;
    cv.height = TEX_H;
    const ctx = cv.getContext("2d");
    if (!ctx) return null;
    paintSphere(ctx, img);
    paintCache.set(img, cv);
  }
  return cv;
}

/** Pinta de antemano las texturas de los logos que ya están decodificados. */
export function warmSphereArt(imgs: Array<HTMLImageElement | null>): void {
  for (const img of imgs) if (img && img.complete && img.naturalWidth) paintedFor(img);
}

export function createGalaxy3D(canvas: HTMLCanvasElement): Galaxy3D {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4000);
  camera.position.set(0, 0, 1500);

  const sphereGeo = new THREE.SphereGeometry(1, 64, 48);
  const entries = new Map<string, SphereEntry>();
  const getEntry = (it: SphereItem): SphereEntry => {
    let e = entries.get(it.key);
    if (e) return e;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
    const rimMat = new THREE.MeshBasicMaterial({
      color: RIM_COLOR,
      side: THREE.BackSide,
      transparent: true,
    });
    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.rotation.order = "YXZ";
    const rim = new THREE.Mesh(sphereGeo, rimMat);
    rim.renderOrder = -1;
    scene.add(rim);
    scene.add(mesh);
    e = { mesh, rim, mat, rimMat, tex: null, painted: false };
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
      // Zoom alrededor de un punto de enfoque (igual que el zoom de los canvas 2D).
      const z = f.zoom;
      const fx = f.focusX - f.w / 2;
      const fy = f.h / 2 - f.focusY;
      camera.zoom = z;
      camera.position.set(fx * (1 - 1 / z), fy * (1 - 1 / z), 1500);
      camera.updateProjectionMatrix();

      const used = new Set<string>();
      for (const it of f.items) {
        const e = getEntry(it);
        used.add(it.key);
        if (!e.painted && it.img && it.img.complete && it.img.naturalWidth) {
          const src = paintedFor(it.img);
          if (src) {
            const tex = new THREE.CanvasTexture(src);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            e.tex = tex;
            e.mat.map = tex;
            e.mat.needsUpdate = true;
          }
          e.painted = true;
        }
        const px = it.x - cw / 2;
        const py = ch / 2 - it.y;
        e.mesh.visible = e.rim.visible = true;
        e.mesh.position.set(px, py, it.z);
        e.mesh.scale.setScalar(it.r);
        e.mesh.rotation.set(it.pitch, it.yaw, 0);
        e.rim.position.set(px, py, it.z);
        e.rim.scale.setScalar(it.r + RIM);
        e.mat.opacity = e.rimMat.opacity = it.alpha;
      }
      for (const [k, e] of entries) if (!used.has(k)) e.mesh.visible = e.rim.visible = false;

      renderer.render(scene, camera);
    },
    dispose() {
      sphereGeo.dispose();
      for (const e of entries.values()) {
        e.mat.dispose();
        e.rimMat.dispose();
        e.tex?.dispose();
      }
      entries.clear();
      renderer.dispose();
    },
  };
}
