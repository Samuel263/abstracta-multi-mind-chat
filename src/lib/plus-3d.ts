/** "omega" en 3D real: cinco piezas extruidas en platino que, cada cierto tiempo, hacen la ola girando en cadena. */
import { ExtrudeGeometry, Group, Mesh, PerspectiveCamera, Scene, ShaderMaterial, ShapePath, WebGLRenderer } from 'three';
import { PLUS_GLYPHS } from './plus-glyphs';

export const WAVE_EVERY_MS = 4500;
const LETTER_SECONDS = 1.15;
const STAGGER_SECONDS = 0.14;
export const WAVE_SECONDS = LETTER_SECONDS + STAGGER_SECONDS * (PLUS_GLYPHS.length - 1);

/** Altura y giro de una letra `seconds` después de empezar la ola. */
export function letterPose(index: number, seconds: number) {
  const t = Math.min(1, Math.max(0, (seconds - index * STAGGER_SECONDS) / LETTER_SECONDS));
  const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  return { lift: Math.sin(Math.PI * t), turn: eased * Math.PI * 2 };
}

function shapesFrom(path: string) {
  const outline = new ShapePath();
  const parts = path.split(' ');
  let i = 0;
  const next = () => Number(parts[i++]);
  while (i < parts.length) {
    const command = parts[i++];
    if (command === 'M') outline.moveTo(next(), next());
    else if (command === 'L') outline.lineTo(next(), next());
    else if (command === 'Q') outline.quadraticCurveTo(next(), next(), next(), next());
    else outline.bezierCurveTo(next(), next(), next(), next(), next(), next());
  }
  return outline.toShapes();
}

/**
 * Platino pulido: refleja un estudio de franjas claras y oscuras (de ahí sale el aspecto de metal),
 * con cepillado fino, cantos brillantes y un barrido de luz lento.
 */
function platinumMaterial(time: { value: number }) {
  return new ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vPos = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vPos;
      varying vec3 vNormal;

      float hash(float n) { return fract(sin(n) * 43758.5453); }
      float grain(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }

      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(cameraPosition - vPos);
        vec3 r = reflect(-v, n);

        // Altura reflejada: la posición curva las franjas para que las caras planas no se vean lisas.
        float h = r.y * 1.1 + vPos.y / 620.0 + sin(vPos.x / 520.0 + uTime * 0.5) * 0.16;
        vec3 col = mix(vec3(0.30, 0.31, 0.34), vec3(0.58, 0.59, 0.61), smoothstep(-0.75, -0.2, h));
        col = mix(col, vec3(0.93, 0.93, 0.92), smoothstep(-0.12, 0.10, h));
        col = mix(col, vec3(0.50, 0.51, 0.54), smoothstep(0.16, 0.30, h)); // horizonte
        col = mix(col, vec3(0.80, 0.80, 0.80), smoothstep(0.34, 0.72, h));
        col = mix(col, vec3(0.98, 0.97, 0.95), smoothstep(0.78, 1.05, h));

        // Cepillado horizontal.
        col *= 0.95 + 0.10 * grain(vPos.y * 0.085);

        // Cantos: el bisel atrapa la luz.
        float bevel = 1.0 - smoothstep(0.55, 0.98, abs(n.z));
        float key = pow(max(dot(r, normalize(vec3(-0.45, 0.65, 0.6))), 0.0), 14.0);
        col = mix(col, col * (0.72 + 0.55 * smoothstep(-0.4, 0.8, n.y)), bevel);
        col += key * vec3(0.42, 0.41, 0.39);

        // Barrido de luz diagonal.
        float sweep = mod(uTime * 0.32, 1.9) * 2600.0 - 2100.0;
        float d = (vPos.x + vPos.y * 0.6 - sweep) / 150.0;
        col += exp(-d * d) * vec3(0.34, 0.34, 0.36);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }`,
  });
}

export function createPlus3D(canvas: HTMLCanvasElement, width: number, height: number) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(3, Math.max(2, window.devicePixelRatio || 1)));
  renderer.setSize(width, height, false);

  const scene = new Scene();

  const time = { value: 0 };
  const word = new Group();
  const gap = 75;
  const total = PLUS_GLYPHS.reduce((sum, glyph) => sum + glyph.advance + gap, -gap);
  const material = platinumMaterial(time);
  let cursor = -total / 2;
  const geometries: ExtrudeGeometry[] = [];
  // Se centra la altura de la x, no cada letra, para que la «g» cuelgue bajo la línea base.
  const letters = PLUS_GLYPHS.map(glyph => {
    const geometry = new ExtrudeGeometry(shapesFrom(glyph.path), { depth: 240, bevelEnabled: true, bevelThickness: 45, bevelSize: 24, bevelOffset: -12, bevelSegments: 4, curveSegments: 10 });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const restY = (box.max.y + box.min.y) / 2;
    geometry.center(); // cada letra gira sobre su propio eje
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.x = cursor + glyph.advance / 2;
    cursor += glyph.advance + gap;
    mesh.userData['restY'] = restY;
    mesh.position.y = restY;
    word.add(mesh);
    return mesh;
  });
  word.position.y = -260;
  scene.add(word);

  // La cámara encuadra la palabra a lo ancho, algo desde arriba para que se vea el grosor.
  const fov = 20;
  const camera = new PerspectiveCamera(fov, width / height, 1, 100000);
  const distance = (total * 1.12) / 2 / (Math.tan((fov * Math.PI) / 360) * camera.aspect);
  camera.position.set(total * 0.08, distance * 0.2, distance);
  camera.lookAt(0, 0, 0);

  return {
    /** `seconds` es el avance de la ola; `clock`, el tiempo que anima los reflejos. */
    render(seconds: number, clock = 0) {
      time.value = clock;
      letters.forEach((letter, index) => {
        const { lift, turn } = letterPose(index, seconds);
        letter.position.y = (letter.userData['restY'] as number) + lift * 230;
        letter.rotation.y = turn - 0.28; // en reposo, ligeramente de lado
      });
      renderer.render(scene, camera);
    },
    dispose() {
      geometries.forEach(geometry => geometry.dispose());
      material.dispose();
      renderer.dispose();
    },
  };
}
