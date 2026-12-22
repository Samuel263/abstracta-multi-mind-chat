/** "omega" en 3D real: cinco piezas extruidas azul hielo que, cada cierto tiempo, hacen la ola girando en cadena. */
import { DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, Scene, ShapePath, WebGLRenderer } from 'three';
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

/** Azul hielo, a juego con la α: de zafiro a escarcha, con vetas suaves que se mueven. */
function iceMaterial(time: { value: number }) {
  const material = new MeshStandardMaterial({ color: '#ffffff', metalness: 0.35, roughness: 0.34, envMapIntensity: 0.55 });
  material.onBeforeCompile = shader => {
    shader.uniforms['uTime'] = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIce;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvIce = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIce;\nuniform float uTime;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float height = clamp(vIce.y / 800.0 + 0.5, 0.0, 1.0);
        float flow = sin(vIce.x * 0.006 + sin(vIce.y * 0.009 + uTime * 0.9) * 1.6 - uTime * 1.3);
        vec3 ice = mix(vec3(0.015, 0.07, 0.42), vec3(0.07, 0.27, 0.8), smoothstep(0.0, 0.55, height));
        ice = mix(ice, vec3(0.32, 0.6, 0.95), smoothstep(0.55, 1.0, height));
        diffuseColor.rgb = ice * (0.94 + 0.12 * flow);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * 0.18;`);
  };
  return material;
}

export function createPlus3D(canvas: HTMLCanvasElement, width: number, height: number) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(3, Math.max(2, window.devicePixelRatio || 1)));
  renderer.setSize(width, height, false);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  const sun = new DirectionalLight('#f2f7ff', 1.4);
  sun.position.set(-2, 3, 4);
  scene.add(sun);

  const time = { value: 0 };
  const word = new Group();
  const gap = 75;
  const total = PLUS_GLYPHS.reduce((sum, glyph) => sum + glyph.advance + gap, -gap);
  const material = iceMaterial(time);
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
    /** `seconds` es el avance de la ola; `clock`, el tiempo que anima las vetas. */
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
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
