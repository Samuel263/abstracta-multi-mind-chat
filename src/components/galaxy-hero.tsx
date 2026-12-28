import { useEffect, useRef, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Meta from "@lobehub/icons/es/Meta/components/Color";
import Nvidia from "@lobehub/icons/es/Nvidia/components/Color";
import Perplexity from "@lobehub/icons/es/Perplexity/components/Color";
import Qwen from "@lobehub/icons/es/Qwen/components/Color";
import Cohere from "@lobehub/icons/es/Cohere/components/Color";
import HuggingFace from "@lobehub/icons/es/HuggingFace/components/Color";
import Microsoft from "@lobehub/icons/es/Microsoft/components/Color";
import Zhipu from "@lobehub/icons/es/Zhipu/components/Color";
import type { ProviderId } from "@/lib/model-providers";
import type { Galaxy3D, SphereItem } from "./galaxy-3d";
import { ProviderLogo } from "./provider-logo";
import { createLogoShader, preloadLogoField, type LogoShader } from "./logo-shader";

/** Qué está pasando en la ventana de agregar proveedor. */
export type GalaxyMode = "idle" | "detecting" | "connect" | "linked";

interface Props {
  mode: GalaxyMode;
  /** Proveedor detectado: aparece conectado con el logo del centro. */
  provider?: ProviderId | undefined;
  /** 'full' = galaxia; 'compact' = solo la esfera del proveedor, de frente, ya conectada. */
  variant?: "full" | "compact";
  /** Al pasar a 'compact', continúa el zoom de la conexión y lo aleja hasta el reposo. */
  enter?: boolean;
  /** La ventana se está cerrando: los logos vuelven al centro. */
  closing?: boolean;
  /** Se llama cuando termina la conexión + zoom (modo 'connect'). */
  onConnected?: () => void;
}

/* Logo de la app (mismo trazo que la barra superior). */
const LOGO_PATH =
  "M772.2 1375C721 1367.8 666.2 1343.1 625.2 1308.8C571.2 1263.8 542.8 1205.5 544.2 1142.5C544.3 1133.6 545 1122.8 545.4 1118.8C546 1114.8 547.1 1105.8 548 1099C561.8 990.9 605.9 866.5 666.5 764.5L679.3 743.1L675.6 740.6C660.8 730.1 545.7 655.4 544.3 655.4C541.9 655.4 511.5 678.9 491.6 696C472 712.8 443.3 742.2 429.7 758.8C391 806.6 370.5 855.9 372.3 896.1C373.1 909.7 373.5 911.9 380.5 926.2C384.5 934.7 389.4 945.5 391.6 950.1C393.8 954.8 402.4 973.4 410.7 991.5C422 1015.7 426 1026 426 1030.5C426 1037 400.1 1159.8 398.4 1162C397.3 1163 374.9 1155.3 344.2 1143C327.6 1136.4 326.3 1135.9 308.3 1127.7C302.4 1125.1 297.5 1122.9 297 1122.9C294.5 1122.9 258 1103.5 247 1096.5C178.2 1052 131.5 977.6 119.7 894.3C117.4 878.2 116.3 833.2 118 823.6C118.4 821.5 119.1 815.3 119.7 809.7C125.3 751.3 140 673.8 156.2 616.9C169.6 569.2 189.9 515.7 209.4 476.5C215.7 463.7 220.8 452.9 220.8 452.6C220.8 452.1 195.2 451.8 163.7 451.8L106.8 451.8L100.5 443.5C88.4 426.9 81.6 412 79.6 397.8C78.5 388.7 78.5 319.3 79.6 308.3C83.9 267.9 89.2 242.1 99.7 209.4C106 189.8 106.6 188.3 118.2 164C149.4 97.9 206.9 38.1 268.6 7.6C283.6 0.2 283.4 0.2 307.2 7.8C370.8 28.1 436.6 91.1 486.8 179.5C491.7 188 497 196.1 498.8 197.5C503.5 201.5 509.3 200.9 528.4 194.7C547.7 188.6 580.9 180.1 600.3 176.5C607.6 175.2 614.8 173.8 616.7 173.5C618.5 173.1 623.6 172.4 628.3 171.8C632.9 171.3 638.3 170.5 640.5 170.2C653.4 168.4 672.1 166.7 700.6 164.8C725.6 163.3 882.4 163.3 907.4 164.8C930.4 166.4 951.3 168.1 955.8 168.7C957.5 169 962.9 169.6 967.5 170.1C972.2 170.7 977.7 171.3 979.9 171.8C982 172.1 986.5 172.7 989.9 173.3C1014.6 176.8 1049.6 185.3 1080.6 195.1C1107.2 203.4 1107.3 203.2 1128.2 167.9C1150.5 129.9 1171.5 102.6 1200.5 73.8C1237.2 37.1 1273 14.8 1312.7 4.2L1325.3 0.8L1336.6 6.2C1398.5 35.5 1458.2 97.1 1489.8 164C1501.5 188.6 1502 190 1508.8 211.4C1517.6 238.6 1522.8 262.9 1526.1 289C1527 296.6 1528.1 305.7 1528.5 309.1C1529.5 317.7 1529.5 389.5 1528.4 397.8C1526.4 412 1519.6 426.9 1507.5 443.5L1501.2 451.8L1444.3 451.8C1412.8 451.8 1387.2 452.1 1387.2 452.6C1387.2 452.9 1392.3 463.7 1398.6 476.5C1430.6 540.8 1457.9 625.5 1473.4 708.7C1478.4 735.5 1486.7 791.2 1488.4 809.7C1488.9 816.1 1489.6 822.7 1490 824.4C1491.7 832.3 1490.4 878.4 1488.3 893.8C1481.3 943.3 1462.2 989.8 1432.3 1030.4C1427.5 1036.7 1415.3 1050.3 1404.9 1060.4C1378.3 1087 1354.6 1102.9 1314.4 1121.4C1276.6 1138.8 1211.5 1164 1209.6 1162C1207.9 1160 1182 1037 1182 1030.7C1182 1027 1184.2 1020 1187.2 1013.2C1194 998.4 1198.4 988.9 1218.3 946.3L1234.9 910.8L1235.5 896.1C1238.5 836.6 1194 762.5 1114.3 694C1093.1 675.8 1066.3 655.4 1063.7 655.4C1062.7 655.4 1041.9 668.6 1017.4 684.6C993 700.8 964.3 719.5 953.7 726.4C943 733.4 933.1 739.8 931.6 741.1C928.8 743.1 929.4 744.5 941.5 764.5C1001.5 865.1 1046.4 991.5 1060 1099C1060.9 1105.8 1062 1114.8 1062.6 1118.8C1065.5 1142.1 1063.7 1173.5 1057.8 1195.4C1041.4 1257.9 992.4 1313.5 923.9 1347.1C873.3 1372.1 820 1381.8 772.2 1375ZM820 1197C842.1 1186.5 871 1164.6 885.9 1147.2C896.6 1134.7 906.4 1119.1 912.8 1105.5C921.1 1087.1 921.4 1088.7 907.8 1082.8C890.2 1075.6 866.5 1068.2 847.7 1064C823.6 1058.9 784.3 1058.9 760 1064.1C742.7 1067.8 711.1 1077.9 696.3 1084.4C687.1 1088.5 687.2 1087.8 695.2 1105.5C711.3 1140.4 739.7 1170 778.4 1191.9C792.4 1199.9 801.2 1203.2 806 1202.4C808.5 1201.9 814.8 1199.6 820 1197Z";
const LOGO_W = 1728;
const LOGO_H = 1498;
const LOGO_CX = 804;
const LOGO_CY = 689;

/** Silueta del logo para el shader: misma caja (LOGO_W x LOGO_H) centrada en el logo. */
const LOGO_SVG = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${LOGO_W}" height="${LOGO_H}" viewBox="${LOGO_CX - LOGO_W / 2} ${LOGO_CY - LOGO_H / 2} ${LOGO_W} ${LOGO_H}"><path fill="#000" fill-rule="evenodd" d="${LOGO_PATH}"/></svg>`,
)}`;

const TAU = Math.PI * 2;
const PROVIDERS: ProviderId[] = [
  "anthropic",
  "google",
  "openai",
  "openrouter",
  "groq",
  "mistral",
  "deepseek",
  "xai",
  "together",
  "fireworks",
  "cerebras",
];
const EXTRAS: Array<[string, () => ReactElement]> = [
  ["meta", () => <Meta size={256} />],
  ["nvidia", () => <Nvidia size={256} />],
  ["perplexity", () => <Perplexity size={256} />],
  ["qwen", () => <Qwen size={256} />],
  ["cohere", () => <Cohere size={256} />],
  ["hf", () => <HuggingFace size={256} />],
  ["microsoft", () => <Microsoft size={256} />],
  ["zhipu", () => <Zhipu size={256} />],
];

const images = new Map<string, HTMLImageElement>();
function iconImage(key: string, make: () => ReactElement): HTMLImageElement {
  let img = images.get(key);
  if (!img) {
    let svg = renderToStaticMarkup(make());
    if (!svg.includes("xmlns="))
      svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    images.set(key, img);
  }
  return img;
}
const providerImage = (id: ProviderId) =>
  iconImage(`p:${id}`, () => <ProviderLogo provider={id} size={256} />);

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
const easeIn = (v: number) => Math.pow(clamp01(v), 3);
const easeInOut = (v: number) => {
  v = clamp01(v);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};
const smooth = (a: number, b: number, v: number) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, v: number) => a + (b - a) * v;

/* Órbitas: radio horizontal como fracción del ancho. */
const ORBIT_FR = [0.2, 0.3, 0.42, 0.56, 0.74];
const ORBIT_W = [0.17, 0.14, 0.11, 0.085, 0.065];
const TILT = -0.07;

interface Chip {
  o: number;
  a: number;
  w: number;
  r: number;
  img: HTMLImageElement | null;
  dot: boolean;
}

function buildScene(): { chips: Chip[] } {
  const rand = rng(7);
  const ids: Array<{ key: string; img: HTMLImageElement }> = [
    ...PROVIDERS.map((p) => ({ key: p, img: providerImage(p) })),
    ...EXTRAS.map(([key, make]) => ({ key, img: iconImage(`x:${key}`, make) })),
  ];
  const slots: Array<[number, number]> = [
    [0, 0.9],
    [0, 4.2],
    [1, 2.2],
    [1, 3.6],
    [1, 5.6],
    [2, 0.3],
    [2, 1.9],
    [2, 3.2],
    [2, 5.0],
    [3, 0.8],
    [3, 2.6],
    [3, 4.0],
    [3, 5.5],
    [4, 0.1],
    [4, 1.5],
    [4, 3.0],
    [4, 4.6],
    [4, 5.9],
  ];
  const chips: Chip[] = slots.map(([o, a], i) => ({
    o,
    a,
    w: ORBIT_W[o]! * 0.9,
    r: 12.5 + (i % 3) * 2.2,
    img: ids[i % ids.length]!.img,
    dot: false,
  }));
  return { chips };
}
let sceneCache: ReturnType<typeof buildScene> | null = null;
const getScene = () => (sceneCache ??= buildScene());

let preloaded: Promise<void> | null = null;
/** Módulo WebGL ya cargado: permite crear las esferas en el primer cuadro, igual que el logo central. */
let galaxy3d: typeof import("./galaxy-3d") | null = null;
/** Precarga todo lo pesado de la animación (three.js, imágenes de logos, campo del logo central). */
export function preloadGalaxy(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return (preloaded ??= (async () => {
    const imgs = [...getScene().chips.map((c) => c.img), ...PROVIDERS.map(providerImage)];
    await Promise.all([
      import("./galaxy-3d").then((m) => {
        galaxy3d = m;
      }),
      preloadLogoField(LOGO_SVG).catch(() => undefined),
      ...imgs.map((img) => img?.decode().catch(() => undefined)),
    ]);
    // Texturas de las bolas ya pintadas: el primer cuadro solo las sube a la GPU.
    galaxy3d?.warmSphereArt(imgs);
  })().catch(() => {
    preloaded = null;
  }));
}

/** Radio (px) de la esfera del proveedor al terminar de llegar, con la galaxia a escala 1. */
const R_FULL_BASE = 40;
/** Zoom final sobre la esfera durante la conexión. */
const ZOOM_END = 2.3;
/** Radio (px) de la esfera en reposo en la vista compacta. */
const R_COMPACT = 44;

export function GalaxyHero({
  mode,
  provider,
  variant = "full",
  enter = false,
  closing = false,
  onConnected,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const logoRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const glBackRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  /** Mitad delantera de las órbitas: encima del logo central y debajo de las esferas delanteras. */
  const ringFrontRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({
    mode,
    provider,
    variant,
    onConnected,
    connectAt: 0,
    zoomAt: 0,
    done: false,
    enterAt: 0,
    enterZoom: 1,
    /** Salida de los logos desde el centro al abrir; regreso al centro al cerrar. Arranca en el primer cuadro. */
    emergeAt: 0,
    closeAt: 0,
    closeFrom: 1,
    spread: 0,
    closing,
    /** Opacidad actual de la galaxia (fondo, órbitas, logo, bolas). */
    galaxy: variant === "compact" || mode === "linked" ? 0 : 1,
    /** Radio aparente (px, ya con zoom) de la esfera del proveedor en el último cuadro. */
    apparentR: 0,
  });

  useEffect(() => {
    const s = live.current;
    if (closing && !s.closing) {
      s.closeAt = performance.now();
      s.closeFrom = s.spread;
    }
    s.closing = closing;
  }, [closing]);

  useEffect(() => {
    const s = live.current;
    s.provider = provider;
    s.onConnected = onConnected;
    const wasCompact = s.variant === "compact";
    s.variant = variant;
    if (variant === "compact" && enter && !wasCompact) {
      // Continúa el zoom donde lo dejó la conexión y lo suelta hasta el tamaño de reposo.
      s.enterAt = performance.now();
      s.enterZoom = Math.min(4.5, Math.max(1.4, (s.apparentR || R_COMPACT * 2) / R_COMPACT));
    } else if (variant !== "compact") s.enterAt = 0;
    if (mode !== s.mode) {
      s.mode = mode;
      if (mode === "connect") {
        s.connectAt = performance.now();
        s.zoomAt = 0;
        s.done = false;
      }
    }
  }, [mode, provider, onConnected, variant, enter]);

  useEffect(() => {
    const el = wrap.current;
    const bg = bgRef.current;
    const cvB = backRef.current;
    const cvG = glRef.current;
    const cvGb = glBackRef.current;
    const cvL = logoRef.current;
    const cvF = frontRef.current;
    const cvR = ringFrontRef.current;
    if (!el || !bg || !cvB || !cvG || !cvGb || !cvF || !cvL || !cvR) return;
    const cb = cvB.getContext("2d");
    const cf = cvF.getContext("2d");
    const cr = cvR.getContext("2d");
    if (!cb || !cf || !cr) {
      // Sin canvas no hay animación: la conexión se da por hecha para no bloquear el flujo.
      const id = window.setInterval(() => {
        if (live.current.mode === "connect" && !live.current.done) {
          live.current.done = true;
          live.current.onConnected?.();
        }
      }, 50);
      return () => window.clearInterval(id);
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const logo = new Path2D(LOGO_PATH);
    const SCENE = getScene();
    const st = live.current;
    let w = 0,
      h = 0,
      dpr = 1,
      raf = 0,
      last = performance.now(),
      speed = 1,
      spin = 0,
      lastGalaxy = -1;
    const tStart = performance.now();

    // --- logo central: shader de degradado fluido -----------------------------------
    let logoState: "loading" | "ready" | "failed" = "loading";
    const ls: LogoShader | null = createLogoShader(
      cvL,
      LOGO_SVG,
      {},
      () => (logoState = "ready"),
      () => (logoState = "failed"),
    );
    if (!ls) logoState = "failed"; // sin WebGL2: se usa el dibujo plano
    let logoPx = "";

    // --- capa WebGL de las esferas, cargada bajo demanda ---------------------------
    let g3: Galaxy3D | null = null;
    let g3b: Galaxy3D | null = null; // esferas de la mitad trasera: debajo del logo central
    let g3State: "loading" | "ready" | "failed" = "loading";
    let disposed = false;
    const initGL = (mod: typeof import("./galaxy-3d"), instant: boolean) => {
      if (disposed) return;
      try {
        g3 = mod.createGalaxy3D(cvG);
        g3b = mod.createGalaxy3D(cvGb);
        if (w) {
          g3.setSize(w, h, dpr);
          g3b.setSize(w, h, dpr);
        }
        g3State = "ready";
        // Con el módulo precargado las esferas ya están en el primer cuadro: sin fundido.
        if (instant) cvG.style.transition = cvGb.style.transition = "none";
        cvG.style.opacity = "1";
        cvGb.style.opacity = "1";
      } catch {
        g3?.dispose();
        g3b?.dispose();
        g3 = null;
        g3b = null;
        g3State = "failed"; // sin WebGL: se usan las bolas planas
      }
    };
    if (galaxy3d) initGL(galaxy3d, true);
    else
      import("./galaxy-3d")
        .then((mod) => {
          galaxy3d = mod;
          initGL(mod, false);
        })
        .catch(() => {
          g3State = "failed";
        });

    const resize = () => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      for (const cv of [cvB, cvF, cvR]) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      g3?.setSize(w, h, dpr);
      g3b?.setSize(w, h, dpr);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!w) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const b = cb!;
      const f = cf!;
      const fr = cr!;
      for (const c of [b, f, fr]) {
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);
      }

      const m = st.mode;
      const compact = st.variant === "compact";
      const solo = compact || m === "linked"; // solo la esfera del proveedor
      const S = Math.max(h / 250, compact ? 0.62 : 0.2);
      const cx = w / 2,
        cy = h / 2;
      const cosT = Math.cos(TILT),
        sinT = Math.sin(TILT);
      const tNow = (now - tStart) / 1000;
      const dark = document.documentElement.dataset["theme"] === "dark";
      const tone = (v: number, a: number) => {
        const g = Math.round(dark ? 255 - v : v);
        return `rgba(${g},${g},${g},${a})`;
      };

      // --- estado de la animación -------------------------------------------------
      const target = m === "detecting" ? 3.2 : m === "connect" ? 3 : 1;
      speed += (target - speed) * Math.min(1, dt * 3);
      if (!reduce) spin += dt * speed;
      const orbitAngle = (_o: number, base: number, wv: number) => base + spin * wv * 2.4;
      // Aplana un poco las órbitas si hace falta para que ni líneas ni bolas se corten arriba o abajo.
      const rxMax = ORBIT_FR[ORBIT_FR.length - 1]! * w;
      const yf = Math.min(1, (h / 2 - 24 * S) / Math.hypot(rxMax * 0.34 * S, rxMax * sinT));
      // Salida desde el centro al abrir (0 → 1) y regreso al centro al cerrar (→ 0).
      // El reloj arranca en el primer cuadro dibujado, no al montar, para que órbitas y bolas salgan juntas.
      if (!st.emergeAt) st.emergeAt = now;
      let ex = reduce ? 1 : easeOut((now - st.emergeAt) / 1100);
      if (st.closeAt && !reduce) ex = st.closeFrom * (1 - easeIn((now - st.closeAt) / 380));
      st.spread = ex;
      const ea = clamp01(ex * 2.2); // opacidad de las bolas mientras salen / vuelven
      const point = (o: number, a: number, jr = 0, jz = 0) => {
        const rx = (ORBIT_FR[o]! * w + jr * S) * ex;
        const ry = (ORBIT_FR[o]! * w * 0.34 * S * yf + jr * 0.34 * S) * ex;
        const x0 = rx * Math.cos(a),
          y0 = ry * Math.sin(a) + jz * S;
        return { x: cx + x0 * cosT - y0 * sinT, y: cy + x0 * sinT + y0 * cosT, d: Math.sin(a) };
      };

      const rFull = R_FULL_BASE * S;
      const rSolo = compact ? Math.min(R_COMPACT, h * 0.36) : rFull;
      let cu = 0; // llegada de la esfera 0..1
      let zoom = 1;
      const focus = { x: cx, y: cy };

      if (m === "connect") {
        cu = reduce ? 1 : clamp01((now - st.connectAt) / 1500);
        if (cu >= 1) {
          if (!st.zoomAt) st.zoomAt = now;
          const zoomV = reduce ? 1 : clamp01((now - st.zoomAt) / 900);
          zoom = 1 + (ZOOM_END - 1) * easeInOut(zoomV);
          if (zoomV >= 1 && !st.done) {
            st.done = true;
            window.setTimeout(() => st.onConnected?.(), 0);
          }
        }
      }
      if (st.enterAt) {
        const ev = clamp01((now - st.enterAt) / 850);
        if (ev < 1) zoom = 1 + (st.enterZoom - 1) * (1 - easeOut(ev));
      }

      // Opacidad de la galaxia: se apaga mientras llega la esfera y no vuelve en la vista solo-esfera.
      let gal: number;
      if (m === "connect") {
        gal = 1 - smooth(0.05, 0.7, cu);
        st.galaxy = gal;
      } else {
        st.galaxy += ((solo ? 0 : 1) - st.galaxy) * Math.min(1, dt * 7);
        if (Math.abs(st.galaxy - (solo ? 0 : 1)) < 0.003) st.galaxy = solo ? 0 : 1;
        gal = st.galaxy;
      }
      if (gal !== lastGalaxy) {
        lastGalaxy = gal;
        const v = gal.toFixed(3);
        bg.style.opacity = v;
        cvB.style.opacity = v;
        cvR.style.opacity = v;
      }
      const showGalaxy = gal > 0.004;

      for (const c of [b, f, fr]) {
        c.save();
        if (zoom !== 1) {
          c.translate(focus.x, focus.y);
          c.scale(zoom, zoom);
          c.translate(-focus.x, -focus.y);
        }
      }

      // --- esfera del proveedor -----------------------------------------------------
      const pv = st.provider;
      let sphere: { x: number; y: number; r: number; yaw: number; alpha: number } | null = null;
      if (pv && m === "connect") {
        const e = easeOut(clamp01(cu / 0.7));
        sphere = {
          x: lerp(cx + w * 0.4, cx, e),
          y: lerp(cy + 46 * S, cy, e) - Math.sin(Math.PI * e) * 28 * S,
          r: lerp(12 * S, rFull, e),
          yaw: reduce ? 0 : lerp(-1.1, 0, e), // termina de frente
          alpha: clamp01(cu / 0.12),
        };
      } else if (pv && solo) {
        sphere = { x: cx, y: cy, r: rSolo, yaw: 0, alpha: 1 };
      }
      st.apparentR = sphere ? sphere.r * zoom : 0;

      // --- helpers de dibujo 2D -----------------------------------------------------
      // Órbitas: líneas finas grises, siempre debajo de las esferas. Cada anillo se dibuja en dos mitades:
      // la trasera (sin(a) < 0) va debajo del logo central y la delantera (sin(a) ≥ 0) por encima de él,
      // como la bola que lo rodea; así el anillo interior pasa por detrás y por delante del logo.
      const ring = (c: CanvasRenderingContext2D, o: number, from: number, to: number) => {
        c.save();
        c.strokeStyle = tone(150, 0.62 - o * 0.07);
        c.lineWidth = Math.max(0.7, 1.05 * S);
        c.beginPath();
        c.ellipse(cx, cy, ORBIT_FR[o]! * w * ex, ORBIT_FR[o]! * w * 0.34 * S * yf * ex, TILT, from, to);
        c.stroke();
        c.restore();
      };
      // Dibujo plano de las bolas: solo si no hay WebGL.
      const drawChip2D = (
        c: CanvasRenderingContext2D,
        x: number,
        y: number,
        r: number,
        img: HTMLImageElement | null,
        alpha: number,
        dot = false,
      ) => {
        c.save();
        c.globalAlpha = alpha;
        if (dot) {
          c.fillStyle = "rgba(255,255,255,.7)";
          c.strokeStyle = "rgba(110,140,230,.7)";
          c.lineWidth = 1;
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
          c.stroke();
        } else {
          c.shadowColor = "rgba(70,90,170,.3)";
          c.shadowBlur = 10 * S;
          c.shadowOffsetY = 2 * S;
          c.fillStyle = "#fff";
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
          c.shadowColor = "transparent";
          c.strokeStyle = "rgba(140,160,225,.35)";
          c.lineWidth = 1;
          c.stroke();
          if (img && img.complete && img.naturalWidth) {
            const sz = r * 1.18;
            c.drawImage(img, x - sz / 2, y - sz / 2, sz, sz);
          }
        }
        c.restore();
      };
      const drawChips2D = (c: CanvasRenderingContext2D, frontHalf: boolean) => {
        for (const ch of SCENE.chips) {
          const pt = point(ch.o, orbitAngle(ch.o, ch.a, ch.w));
          if (pt.d >= 0 !== frontHalf) continue;
          drawChip2D(
            c,
            pt.x,
            pt.y,
            ch.r * S * (frontHalf ? 1.06 : 0.9),
            ch.img,
            (frontHalf ? 1 : 0.8) * (c === f ? gal : 1),
            ch.dot,
          );
        }
      };
      const drawLogo2D = (c: CanvasRenderingContext2D) => {
        const k = ((98 * S) / LOGO_H) * Math.max(0.01, gal);
        c.save();
        c.translate(cx, cy);
        c.scale(k, k);
        c.translate(-LOGO_CX, -LOGO_CY);
        const g = c.createLinearGradient(0, 0, LOGO_W, LOGO_H);
        g.addColorStop(0, "#e7e6df");
        g.addColorStop(0.55, "#8e8d88");
        g.addColorStop(1, "#333333");
        c.shadowColor = "transparent";
        c.shadowBlur = (26 * S) / k;
        c.fillStyle = g;
        c.fill(logo, "evenodd");
        c.shadowColor = "transparent";
        c.save();
        c.clip(logo, "evenodd");
        const hi = c.createLinearGradient(0, 0, 0, LOGO_H);
        hi.addColorStop(0, "rgba(255,255,255,.65)");
        hi.addColorStop(0.5, "rgba(255,255,255,.05)");
        hi.addColorStop(1, "rgba(30,32,40,.25)");
        c.fillStyle = hi;
        c.fillRect(-100, -100, LOGO_W + 200, LOGO_H + 200);
        c.restore();
        c.lineWidth = 10;
        c.strokeStyle = "rgba(255,255,255,.55)";
        c.stroke(logo);
        c.restore();
      };

      // --- galaxia 2D: capa trasera -------------------------------------------------
      if (showGalaxy) {
        const glow = b.createRadialGradient(cx, cy, 0, cx, cy, 120 * S);
        glow.addColorStop(0, `rgba(255,255,255,${dark ? 0.12 : 0.9})`);
        glow.addColorStop(0.4, `rgba(255,255,255,${dark ? 0.06 : 0.5})`);
        glow.addColorStop(1, "rgba(255,255,255,0)");
        b.fillStyle = glow;
        b.fillRect(cx - 130 * S, cy - 130 * S, 260 * S, 260 * S);
        for (let o = ORBIT_FR.length - 1; o >= 0; o--) {
          ring(b, o, Math.PI, TAU);
          ring(fr, o, 0, Math.PI);
        }
      }

      // --- logo central (shader de degradado fluido) --------------------------------
      const pulse = m === "detecting" ? 1 + Math.sin(tNow * 7) * 0.025 : 1;
      if (logoState === "failed" && showGalaxy) drawLogo2D(b);
      if (ls && logoState === "ready") {
        if (gal > 0.01) {
          const cssH = 98 * S;
          const cssW = cssH * (LOGO_W / LOGO_H);
          const sizeKey = `${cssW.toFixed(1)}x${cssH.toFixed(1)}@${dpr}`;
          if (sizeKey !== logoPx) {
            logoPx = sizeKey;
            cvL.style.width = `${cssW}px`;
            cvL.style.height = `${cssH}px`;
            cvL.width = Math.round(cssW * dpr);
            cvL.height = Math.round(cssH * dpr);
          }
          // Se encoge hasta desaparecer mientras llega la esfera del proveedor.
          cvL.style.transform = `translate(-50%, -50%) scale(${(pulse * gal * zoom).toFixed(4)})`;
          cvL.style.visibility = "visible";
          ls.render(tNow);
        } else cvL.style.visibility = "hidden";
      }

      // --- esferas (WebGL) o bolas planas si no hay WebGL -----------------------------
      if (g3 && g3State === "ready") {
        const items: SphereItem[] = [];
        const itemsBack: SphereItem[] = [];
        if (showGalaxy) {
          SCENE.chips.forEach((ch, i) => {
            const pt = point(ch.o, orbitAngle(ch.o, ch.a, ch.w));
            (pt.d < 0 ? itemsBack : items).push({
              key: `c${i}`,
              img: ch.img,
              x: pt.x,
              y: pt.y,
              z: pt.d * 70,
              r: ch.r * S * 1.12 * (0.4 + 0.6 * ex),
              alpha: gal * ea,
              yaw: 0,
              pitch: 0,
            });
          });
        }
        if (sphere && pv) {
          items.push({
            key: `link:${pv}`,
            img: providerImage(pv),
            x: sphere.x,
            y: sphere.y,
            z: 300,
            r: sphere.r,
            alpha: sphere.alpha,
            yaw: sphere.yaw,
            pitch: 0,
          });
        }
        g3.render({ w, h, zoom, focusX: focus.x, focusY: focus.y, items });
        g3b?.render({ w, h, zoom, focusX: focus.x, focusY: focus.y, items: itemsBack });
      } else if (g3State === "failed" && showGalaxy) {
        drawChips2D(b, false);
        drawChips2D(f, true);
      }

      if (g3State === "failed" && sphere && pv)
        drawChip2D(f, sphere.x, sphere.y, sphere.r, providerImage(pv), sphere.alpha);
      b.restore();
      f.restore();
      fr.restore();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      g3?.dispose();
      g3b?.dispose();
      g3 = null;
      g3b = null;
      ls?.dispose();
    };
  }, []);

  return (
    <div ref={wrap} className={`gx gx-${variant}`} aria-hidden="true">
      <div ref={bgRef} className="gx-bgwrap">
        <div className="gx-bg" />
      </div>
      <canvas ref={backRef} className="gx-canvas" />
      <canvas ref={glBackRef} className="gx-canvas gx-gl" />
      <canvas ref={logoRef} className="gx-logo" />
      <canvas ref={ringFrontRef} className="gx-canvas" />
      <canvas ref={glRef} className="gx-canvas gx-gl" />
      <canvas ref={frontRef} className="gx-canvas" />
    </div>
  );
}
