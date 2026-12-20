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
import { monoLogo } from "./mono-logo";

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
  /** Se llama cuando termina la conexión + zoom (modo 'connect'). */
  onConnected?: () => void;
}

/* Logo de la app (mismo trazo que la barra superior). */
const LOGO_PATH =
  "M158.0 225.0C142.7 243.7 129.7 261.7 117.0 281.0C104.3 300.3 93.2 319.2 82.0 341.0C70.8 362.8 59.2 388.5 50.0 412.0C40.8 435.5 33.8 456.3 27.0 482.0C20.2 507.7 13.0 543.3 9.0 566.0C5.0 588.7 4.5 600.7 3.0 618.0C1.5 635.3 0.5 651.3 0.0 670.0C-0.5 688.7 -0.5 710.7 0.0 730.0C0.5 749.3 1.3 767.0 3.0 786.0C4.7 805.0 6.2 822.0 10.0 844.0C13.8 866.0 19.5 893.7 26.0 918.0C32.5 942.3 40.0 966.5 49.0 990.0C58.0 1013.5 70.5 1039.8 80.0 1059.0C89.5 1078.2 94.5 1087.3 106.0 1105.0C117.5 1122.7 134.8 1147.3 149.0 1165.0C163.2 1182.7 175.0 1195.5 191.0 1211.0C207.0 1226.5 225.2 1243.0 245.0 1258.0C264.8 1273.0 288.8 1288.8 310.0 1301.0C331.2 1313.2 352.3 1322.7 372.0 1331.0C391.7 1339.3 406.8 1344.8 428.0 1351.0C449.2 1357.2 476.7 1364.0 499.0 1368.0C521.3 1372.0 542.3 1373.5 562.0 1375.0C581.7 1376.5 593.3 1377.5 617.0 1377.0C640.7 1376.5 678.2 1375.0 704.0 1372.0C729.8 1369.0 751.8 1363.7 772.0 1359.0C792.2 1354.3 806.0 1350.7 825.0 1344.0C844.0 1337.3 866.3 1328.3 886.0 1319.0C905.7 1309.7 924.3 1299.5 943.0 1288.0C961.7 1276.5 979.2 1264.8 998.0 1250.0C1016.8 1235.2 1040.7 1213.5 1056.0 1199.0C1071.3 1184.5 1077.5 1177.7 1090.0 1163.0C1102.5 1148.3 1120.0 1125.7 1131.0 1111.0C1142.0 1096.3 1150.0 1084.3 1156.0 1075.0C1162.0 1065.7 1164.2 1059.0 1167.0 1055.0C1169.8 1051.0 1173.0 1051.0 1173.0 1051.0C1173.0 1051.0 1175.7 1049.2 1179.0 1059.0C1182.3 1068.8 1186.5 1090.5 1193.0 1110.0C1199.5 1129.5 1208.3 1154.2 1218.0 1176.0C1227.7 1197.8 1239.3 1221.3 1251.0 1241.0C1262.7 1260.7 1277.2 1280.3 1288.0 1294.0C1298.8 1307.7 1307.2 1315.0 1316.0 1323.0C1324.8 1331.0 1332.0 1336.3 1341.0 1342.0C1350.0 1347.7 1362.0 1353.5 1370.0 1357.0C1378.0 1360.5 1381.8 1361.3 1389.0 1363.0C1396.2 1364.7 1405.3 1366.3 1413.0 1367.0C1420.7 1367.7 1427.5 1367.7 1435.0 1367.0C1442.5 1366.3 1450.5 1364.8 1458.0 1363.0C1465.5 1361.2 1471.5 1359.8 1480.0 1356.0C1488.5 1352.2 1499.5 1346.7 1509.0 1340.0C1518.5 1333.3 1529.7 1323.2 1537.0 1316.0C1544.3 1308.8 1547.2 1305.0 1553.0 1297.0C1558.8 1289.0 1565.7 1280.0 1572.0 1268.0C1578.3 1256.0 1585.7 1242.0 1591.0 1225.0C1596.3 1208.0 1601.3 1181.8 1604.0 1166.0C1606.7 1150.2 1606.8 1144.5 1607.0 1130.0C1607.2 1115.5 1606.2 1093.8 1605.0 1079.0C1603.8 1064.2 1602.3 1053.2 1600.0 1041.0C1597.7 1028.8 1592.8 1012.2 1591.0 1006.0C1589.2 999.8 1589.0 1004.0 1589.0 1004.0C1589.0 1004.0 1588.0 1001.8 1585.0 1006.0C1582.0 1010.2 1577.5 1019.8 1571.0 1029.0C1564.5 1038.2 1554.0 1052.0 1546.0 1061.0C1538.0 1070.0 1529.2 1077.7 1523.0 1083.0C1516.8 1088.3 1514.3 1089.8 1509.0 1093.0C1503.7 1096.2 1498.8 1099.3 1491.0 1102.0C1483.2 1104.7 1471.5 1108.0 1462.0 1109.0C1452.5 1110.0 1441.5 1109.0 1434.0 1108.0C1426.5 1107.0 1422.7 1105.2 1417.0 1103.0C1411.3 1100.8 1406.8 1099.5 1400.0 1095.0C1393.2 1090.5 1384.7 1085.0 1376.0 1076.0C1367.3 1067.0 1356.2 1053.2 1348.0 1041.0C1339.8 1028.8 1332.5 1014.3 1327.0 1003.0C1321.5 991.7 1320.8 991.0 1315.0 973.0C1309.2 955.0 1295.8 910.5 1292.0 895.0C1288.2 879.5 1285.5 900.8 1292.0 880.0C1298.5 859.2 1315.3 820.2 1331.0 770.0C1346.7 719.8 1357.5 685.3 1386.0 579.0C1414.5 472.7 1478.5 221.3 1502.0 132.0C1525.5 42.7 1522.5 60.0 1527.0 43.0C1531.5 26.0 1529.3 33.0 1529.0 30.0C1528.7 27.0 1571.3 25.8 1525.0 25.0C1478.7 24.2 1297.3 24.2 1251.0 25.0C1204.7 25.8 1263.5 -29.7 1247.0 30.0C1230.5 89.7 1169.2 321.3 1152.0 383.0C1134.8 444.7 1144.0 400.0 1144.0 400.0C1144.0 400.0 1139.3 398.0 1137.0 393.0C1134.7 388.0 1135.0 383.2 1130.0 370.0C1125.0 356.8 1118.2 337.2 1107.0 314.0C1095.8 290.8 1077.3 254.5 1063.0 231.0C1048.7 207.5 1035.8 191.0 1021.0 173.0C1006.2 155.0 985.7 134.7 974.0 123.0C962.3 111.3 961.0 110.8 951.0 103.0C941.0 95.2 929.2 85.5 914.0 76.0C898.8 66.5 879.3 55.0 860.0 46.0C840.7 37.0 819.0 28.5 798.0 22.0C777.0 15.5 756.3 10.7 734.0 7.0C711.7 3.3 691.7 0.8 664.0 0.0C636.3 -0.8 596.3 -0.3 568.0 2.0C539.7 4.3 518.3 8.5 494.0 14.0C469.7 19.5 439.2 29.5 422.0 35.0C404.8 40.5 404.2 41.2 391.0 47.0C377.8 52.8 362.0 59.2 343.0 70.0C324.0 80.8 294.0 100.3 277.0 112.0C260.0 123.7 252.3 130.5 241.0 140.0C229.7 149.5 222.8 154.8 209.0 169.0C195.2 183.2 173.3 206.3 158.0 225.0ZM690.0 108.0C701.3 108.2 702.5 108.5 711.0 110.0C719.5 111.5 731.0 114.0 741.0 117.0C751.0 120.0 760.0 123.0 771.0 128.0C782.0 133.0 792.8 137.7 807.0 147.0C821.2 156.3 841.8 171.7 856.0 184.0C870.2 196.3 880.2 207.5 892.0 221.0C903.8 234.5 914.3 246.7 927.0 265.0C939.7 283.3 956.7 311.2 968.0 331.0C979.3 350.8 985.8 364.5 995.0 384.0C1004.2 403.5 1011.5 417.7 1023.0 448.0C1034.5 478.3 1053.8 534.3 1064.0 566.0C1074.2 597.7 1080.5 623.7 1084.0 638.0C1087.5 652.3 1091.7 627.0 1085.0 652.0C1078.3 677.0 1059.2 743.7 1044.0 788.0C1028.8 832.3 1009.2 882.0 994.0 918.0C978.8 954.0 963.8 982.5 953.0 1004.0C942.2 1025.5 941.5 1027.2 929.0 1047.0C916.5 1066.8 891.0 1105.0 878.0 1123.0C865.0 1141.0 860.8 1144.3 851.0 1155.0C841.2 1165.7 831.3 1176.2 819.0 1187.0C806.7 1197.8 787.2 1212.7 777.0 1220.0C766.8 1227.3 766.8 1226.5 758.0 1231.0C749.2 1235.5 733.3 1243.2 724.0 1247.0C714.7 1250.8 712.2 1251.7 702.0 1254.0C691.8 1256.3 676.7 1259.8 663.0 1261.0C649.3 1262.2 632.5 1261.8 620.0 1261.0C607.5 1260.2 598.2 1258.3 588.0 1256.0C577.8 1253.7 568.5 1250.7 559.0 1247.0C549.5 1243.3 541.8 1240.3 531.0 1234.0C520.2 1227.7 504.8 1217.5 494.0 1209.0C483.2 1200.5 474.3 1191.5 466.0 1183.0C457.7 1174.5 451.5 1167.7 444.0 1158.0C436.5 1148.3 428.8 1137.7 421.0 1125.0C413.2 1112.3 405.5 1100.0 397.0 1082.0C388.5 1064.0 376.7 1034.8 370.0 1017.0C363.3 999.2 361.2 990.2 357.0 975.0C352.8 959.8 348.8 944.8 345.0 926.0C341.2 907.2 337.2 886.2 334.0 862.0C330.8 837.8 327.7 804.2 326.0 781.0C324.3 757.8 324.0 747.7 324.0 723.0C324.0 698.3 325.2 655.0 326.0 633.0C326.8 611.0 326.3 612.3 329.0 591.0C331.7 569.7 336.2 534.5 342.0 505.0C347.8 475.5 357.7 437.0 364.0 414.0C370.3 391.0 374.3 382.0 380.0 367.0C385.7 352.0 391.0 339.0 398.0 324.0C405.0 309.0 413.5 291.7 422.0 277.0C430.5 262.3 441.0 247.3 449.0 236.0C457.0 224.7 461.7 218.5 470.0 209.0C478.3 199.5 490.2 187.3 499.0 179.0C507.8 170.7 513.0 166.2 523.0 159.0C533.0 151.8 548.3 142.0 559.0 136.0C569.7 130.0 576.8 126.8 587.0 123.0C597.2 119.2 610.7 115.3 620.0 113.0C629.3 110.7 631.3 109.8 643.0 109.0C654.7 108.2 678.7 107.8 690.0 108.0Z";
const LOGO_W = 1728;
const LOGO_H = 1498;
const LOGO_CX = 804;
const LOGO_CY = 689;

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

interface Particle {
  o: number;
  a: number;
  w: number;
  jr: number;
  jz: number;
  s: number;
  /** Nivel de gris 0..255 (0 = negro). */
  c: number;
  al: number;
}
interface Spoke {
  a: number;
  d: number;
  s: number;
  v: number;
  al: number;
  ph: number;
}
interface Chip {
  o: number;
  a: number;
  w: number;
  r: number;
  img: HTMLImageElement | null;
  dot: boolean;
  /** Rayos con puntos que salen de la bola (como un estallido). */
  spokes: Spoke[];
  /** Fase del anillo morado que pulsa alrededor; null = sin anillo. */
  pulse: number | null;
}

/** Estallido de puntos grises con rayos finos alrededor de una bola. */
function makeSpokes(rand: () => number): Spoke[] {
  const n = 22 + Math.floor(rand() * 22);
  const reach = 0.7 + rand() * 0.55;
  return Array.from({ length: n }, () => {
    const big = rand() < 0.16;
    return {
      a: rand() * TAU,
      d: (5 + Math.pow(rand(), 1.1) * 34) * reach,
      s: big ? 1.6 + rand() * 1.6 : 0.45 + rand() * 0.95,
      v: big ? 70 + rand() * 40 : 120 + rand() * 80,
      al: 0.55 + rand() * 0.4,
      ph: rand() * TAU,
    };
  });
}

function buildScene(): { particles: Particle[]; chips: Chip[] } {
  const rand = rng(7);
  const g = () => (rand() + rand() + rand() - 1.5) / 1.5;
  const palette = [40, 62, 88, 118, 150, 182, 206];
  const clusters = Array.from({ length: 9 }, () => ({
    o: Math.floor(rand() * 5),
    a: rand() * TAU,
    spread: 0.1 + rand() * 0.16,
    depth: 6 + rand() * 14,
  }));
  const particles: Particle[] = [];
  for (let i = 0; i < 420; i++) {
    const clustered = rand() < 0.5;
    const cl = clusters[Math.floor(rand() * clusters.length)]!;
    const o = clustered ? cl.o : Math.floor(rand() * 5);
    const a = clustered ? cl.a + g() * cl.spread : rand() * TAU;
    const w = ORBIT_W[o]! * (0.75 + rand() * 0.5) * (rand() < 0.5 ? 1 : 0.9);
    particles.push({
      o,
      a,
      w,
      jr: g() * (clustered ? cl.depth : 9),
      jz: g() * (clustered ? cl.depth * 0.7 : 7),
      s: 0.6 + Math.pow(rand(), 2.4) * 2.2,
      c: palette[Math.floor(rand() * palette.length)]!,
      al: 0.35 + rand() * 0.6,
    });
  }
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
    spokes: makeSpokes(rand),
    pulse: i % 3 === 1 ? rand() : null,
  }));
  for (let i = 0; i < 9; i++)
    chips.push({
      o: Math.floor(rand() * 5),
      a: rand() * TAU,
      w: ORBIT_W[0]! * (0.4 + rand() * 0.6),
      r: 2.4 + rand() * 2.2,
      img: null,
      dot: true,
      spokes: [],
      pulse: null,
    });
  return { particles, chips };
}
let sceneCache: ReturnType<typeof buildScene> | null = null;
const getScene = () => (sceneCache ??= buildScene());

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
  onConnected,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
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
    /** Opacidad actual de la galaxia (fondo, órbitas, logo, bolas). */
    galaxy: variant === "compact" || mode === "linked" ? 0 : 1,
    /** Radio aparente (px, ya con zoom) de la esfera del proveedor en el último cuadro. */
    apparentR: 0,
  });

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
    const cvF = frontRef.current;
    if (!el || !bg || !cvB || !cvG || !cvF) return;
    const cb = cvB.getContext("2d");
    const cf = cvF.getContext("2d");
    if (!cb || !cf) {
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

    // --- capa WebGL (logo de cristal + esferas), cargada bajo demanda ---------------
    let g3: Galaxy3D | null = null;
    let g3State: "loading" | "ready" | "failed" = "loading";
    let disposed = false;
    import("./galaxy-3d")
      .then(({ createGalaxy3D }) => {
        if (disposed) return;
        try {
          g3 = createGalaxy3D(cvG, { path: LOGO_PATH, cx: LOGO_CX, cy: LOGO_CY });
          if (w) g3.setSize(w, h, dpr);
          g3State = "ready";
          cvG.style.opacity = "1";
        } catch {
          g3 = null;
          g3State = "failed"; // sin WebGL: se usa el dibujo plano de siempre
        }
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
      for (const cv of [cvB, cvF]) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      g3?.setSize(w, h, dpr);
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
      for (const c of [b, f]) {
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
      const point = (o: number, a: number, jr = 0, jz = 0) => {
        const rx = ORBIT_FR[o]! * w + jr * S;
        const ry = ORBIT_FR[o]! * w * 0.34 * S + jr * 0.34 * S;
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
        // El borde difuminado se relaja a medida que se apaga la galaxia (la esfera no se recorta).
        el.style.setProperty("--gx-f", v);
      }
      const showGalaxy = gal > 0.004;

      for (const c of [b, f]) {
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
      const ring = (c: CanvasRenderingContext2D, o: number, backHalf: boolean) => {
        const rx = ORBIT_FR[o]! * w;
        const ry = rx * 0.34 * S;
        c.save();
        c.globalAlpha = (backHalf ? 0.6 : 1) * (c === f ? gal : 1);
        c.strokeStyle = tone(150, 0.62 - o * 0.07);
        c.lineWidth = Math.max(0.7, 1.05 * S);
        c.beginPath();
        c.ellipse(cx, cy, rx, ry, TILT, backHalf ? Math.PI : 0, backHalf ? TAU : Math.PI);
        c.stroke();
        c.restore();
      };
      const drawParticles = (c: CanvasRenderingContext2D, frontHalf: boolean) => {
        for (const p of SCENE.particles) {
          const a = orbitAngle(p.o, p.a, p.w);
          const pt = point(p.o, a, p.jr, p.jz);
          if (pt.d >= 0 !== frontHalf) continue;
          c.globalAlpha = p.al * (frontHalf ? 1 : 0.6) * (c === f ? gal : 1);
          c.fillStyle = tone(p.c, 1);
          if (p.s < 1.2) c.fillRect(pt.x, pt.y, p.s * S + 0.4, p.s * S + 0.4);
          else {
            c.beginPath();
            c.arc(pt.x, pt.y, p.s * S * 0.7, 0, TAU);
            c.fill();
          }
        }
        c.globalAlpha = 1;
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
            c.drawImage(monoLogo(img, 128), x - sz / 2, y - sz / 2, sz, sz);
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
        g.addColorStop(0, "#f1f2f5");
        g.addColorStop(0.5, "#c3c6cd");
        g.addColorStop(1, "#8d9199");
        c.shadowColor = "rgba(50,55,65,.35)";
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
        for (let o = ORBIT_FR.length - 1; o >= 0; o--) ring(b, o, true);
        drawParticles(b, false);
      }

      // --- estallidos de puntos y pulsos morados alrededor de cada bola -----------------
      if (showGalaxy) {
        SCENE.chips.forEach((ch) => {
          if (ch.dot) return;
          const pt = point(ch.o, orbitAngle(ch.o, ch.a, ch.w));
          const rr = ch.r * S * (0.98 + 0.08 * pt.d) * 1.12;
          const depthA = 0.7 + 0.3 * pt.d;
          b.lineWidth = Math.max(0.5, 0.6 * S);
          b.strokeStyle = tone(150, 0.32 * depthA);
          b.beginPath();
          for (const sp of ch.spokes) {
            const dist = rr * 1.25 + sp.d * S * (1 + 0.12 * Math.sin(tNow * 0.9 + sp.ph));
            b.moveTo(pt.x + Math.cos(sp.a) * rr * 1.1, pt.y + Math.sin(sp.a) * rr * 1.1);
            b.lineTo(pt.x + Math.cos(sp.a) * dist, pt.y + Math.sin(sp.a) * dist);
          }
          b.stroke();
          for (const sp of ch.spokes) {
            const dist = rr * 1.25 + sp.d * S * (1 + 0.12 * Math.sin(tNow * 0.9 + sp.ph));
            b.fillStyle = tone(sp.v, sp.al * depthA);
            b.beginPath();
            b.arc(pt.x + Math.cos(sp.a) * dist, pt.y + Math.sin(sp.a) * dist, sp.s * S, 0, TAU);
            b.fill();
          }
          if (ch.pulse !== null) {
            const t = reduce ? 0.35 : (tNow / 2.8 + ch.pulse) % 1;
            b.strokeStyle = `rgba(139,92,246,${(1 - t) * 0.8 * depthA})`;
            b.lineWidth = Math.max(0.8, 1 * S);
            b.beginPath();
            b.arc(pt.x, pt.y, rr * (1.3 + t * 1.5), 0, TAU);
            b.stroke();
            b.strokeStyle = `rgba(139,92,246,${0.55 * depthA})`;
            b.beginPath();
            b.arc(pt.x - rr * 1.9, pt.y + rr * 0.5, rr * 0.55, 0, TAU);
            b.stroke();
            b.fillStyle = `rgba(139,92,246,${0.8 * depthA})`;
            b.beginPath();
            b.arc(pt.x - rr * 1.2, pt.y + rr * 0.1, 2.4 * S, 0, TAU);
            b.fill();
          }
        });
      }

      // --- logo + esferas (WebGL) o dibujo plano si no hay WebGL ---------------------
      const pulse = m === "detecting" ? 1 + Math.sin(tNow * 7) * 0.025 : 1;
      if (g3 && g3State === "ready") {
        const items: SphereItem[] = [];
        if (showGalaxy) {
          SCENE.chips.forEach((ch, i) => {
            const pt = point(ch.o, orbitAngle(ch.o, ch.a, ch.w));
            items.push({
              key: `c${i}`,
              img: ch.img,
              dot: ch.dot,
              x: pt.x,
              y: pt.y,
              z: pt.d * 70,
              r: ch.r * S * (0.98 + 0.08 * pt.d) * (ch.dot ? 1 : 1.12),
              alpha: 0.9 + 0.1 * pt.d,
              yaw: reduce ? 0.25 : Math.sin(tNow * 0.9 + ch.a * 3) * 0.5,
              pitch: 0.12,
            });
          });
        }
        if (sphere && pv) {
          items.push({
            key: `link:${pv}`,
            img: providerImage(pv),
            dot: false,
            x: sphere.x,
            y: sphere.y,
            z: 300,
            r: sphere.r,
            alpha: sphere.alpha,
            yaw: sphere.yaw,
            pitch: 0,
          });
        }
        g3.render({
          w,
          h,
          zoom,
          focusX: focus.x,
          focusY: focus.y,
          // El logo se encoge hasta desaparecer mientras llega la esfera.
          logo:
            gal > 0.01
              ? {
                  k: ((98 * S) / LOGO_H) * pulse * gal,
                  yaw: 0,
                  pitch: 0,
                }
              : null,
          items,
        });
      } else if (g3State === "failed" && showGalaxy) {
        drawChips2D(b, false);
        drawLogo2D(b);
        drawChips2D(f, true);
      }

      // --- galaxia 2D: capa delantera -----------------------------------------------
      if (showGalaxy) {
        for (let o = ORBIT_FR.length - 1; o >= 0; o--) ring(f, o, false);
        drawParticles(f, true);
        if (m === "detecting") {
          for (let i = 0; i < 3; i++) {
            const ph = (tNow * 1.1 + i / 3) % 1;
            f.save();
            f.globalAlpha = (1 - ph) * 0.8 * gal;
            f.strokeStyle = tone(i % 2 ? 110 : 150, 1);
            f.lineWidth = 1.6 * S;
            f.beginPath();
            f.ellipse(cx, cy, (50 + ph * 150) * S, (50 + ph * 150) * S * 0.42, TILT, 0, TAU);
            f.stroke();
            f.restore();
          }
        }
      }
      if (g3State === "failed" && sphere && pv)
        drawChip2D(f, sphere.x, sphere.y, sphere.r, providerImage(pv), sphere.alpha);
      b.restore();
      f.restore();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      g3?.dispose();
      g3 = null;
    };
  }, []);

  return (
    <div ref={wrap} className={`gx gx-${variant}`} aria-hidden="true">
      <div ref={bgRef} className="gx-bg" />
      <canvas ref={backRef} className="gx-canvas" />
      <canvas ref={glRef} className="gx-canvas gx-gl" />
      <canvas ref={frontRef} className="gx-canvas" />
    </div>
  );
}
