/** "OMEGA" en 3D real: cinco piezas extruidas de oro que, cada cierto tiempo, hacen la ola girando en cadena. */
import { ACESFilmicToneMapping, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, Scene, ShapePath, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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

export function createPlus3D(canvas: HTMLCanvasElement, width: number, height: number) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(3, Math.max(2, window.devicePixelRatio || 1)));
  renderer.setSize(width, height, false);
  renderer.toneMapping = ACESFilmicToneMapping;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  const sun = new DirectionalLight('#fff4dc', 2.2);
  sun.position.set(-2, 3, 4);
  scene.add(sun);

  const material = new MeshStandardMaterial({ color: '#f0bd5e', metalness: 1, roughness: 0.24 });
  const word = new Group();
  const gap = 45;
  const total = PLUS_GLYPHS.reduce((sum, glyph) => sum + glyph.advance + gap, -gap);
  let cursor = -total / 2;
  const geometries: ExtrudeGeometry[] = [];
  const letters = PLUS_GLYPHS.map(glyph => {
    const geometry = new ExtrudeGeometry(shapesFrom(glyph.path), { depth: 240, bevelEnabled: true, bevelThickness: 45, bevelSize: 24, bevelOffset: -12, bevelSegments: 4, curveSegments: 10 });
    geometry.center(); // cada letra gira sobre su propio eje
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.x = cursor + glyph.advance / 2;
    cursor += glyph.advance + gap;
    word.add(mesh);
    return mesh;
  });
  scene.add(word);

  // La cámara encuadra la palabra a lo ancho, algo desde arriba para que se vea el grosor.
  const fov = 20;
  const camera = new PerspectiveCamera(fov, width / height, 1, 100000);
  const distance = (total * 1.12) / 2 / (Math.tan((fov * Math.PI) / 360) * camera.aspect);
  camera.position.set(total * 0.08, distance * 0.2, distance);
  camera.lookAt(0, 0, 0);

  return {
    render(seconds: number) {
      letters.forEach((letter, index) => {
        const { lift, turn } = letterPose(index, seconds);
        letter.position.y = lift * 230;
        letter.rotation.y = turn - 0.28; // en reposo, ligeramente de lado
      });
      renderer.render(scene, camera);
    },
    dispose() {
      geometries.forEach(geometry => geometry.dispose());
      material.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
