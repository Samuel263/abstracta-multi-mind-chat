/** "omega" en 3D real: cinco piezas extruidas de oro que, cada cierto tiempo, hacen la ola girando en cadena. */
import { ACESFilmicToneMapping, AdditiveBlending, CanvasTexture, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, Scene, ShapePath, Sprite, SpriteMaterial, SRGBColorSpace, WebGLRenderer } from 'three';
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

/** Oro líquido: degradado de bronce a champán, vetas que se mueven y un destello que barre la palabra. */
function goldMaterial(time: { value: number }, span: number) {
  const material = new MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.17, envMapIntensity: 1.05 });
  material.onBeforeCompile = shader => {
    shader.uniforms['uTime'] = time;
    shader.uniforms['uSpan'] = { value: span };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGold;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGold = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGold;\nuniform float uTime;\nuniform float uSpan;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float height = clamp(vGold.y / 800.0 + 0.5, 0.0, 1.0);
        float flow = sin(vGold.x * 0.006 + sin(vGold.y * 0.009 + uTime * 0.9) * 1.6 - uTime * 1.3);
        vec3 gold = mix(vec3(0.36, 0.11, 0.0), vec3(1.0, 0.52, 0.04), smoothstep(0.0, 0.55, height));
        gold = mix(gold, vec3(1.0, 0.8, 0.28), smoothstep(0.55, 1.0, height));
        diffuseColor.rgb = gold * (0.92 + 0.16 * flow);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float sweep = mod(uTime / 3.2, 1.0) * uSpan * 2.4 - uSpan * 1.2;
        float slant = vGold.x + vGold.y * 0.55 - sweep;
        float glint = exp(-pow(slant / 150.0, 2.0)) + 0.5 * exp(-pow((slant + 380.0) / 45.0, 2.0));
        totalEmissiveRadiance += vec3(1.0, 0.74, 0.25) * glint * 0.8 + gold * 0.16;`);
  };
  return material;
}

/** Destello de cuatro puntas para los brillos que titilan sobre las letras. */
function sparkleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  g.translate(32, 32);
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, 12);
  halo.addColorStop(0, 'rgba(255,255,255,1)');
  halo.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = halo;
  g.fillRect(-32, -32, 64, 64);
  g.fillStyle = '#fff6dc';
  g.beginPath();
  g.moveTo(0, -31);
  for (const [x, y] of [[2.5, -2.5], [31, 0], [2.5, 2.5], [0, 31], [-2.5, 2.5], [-31, 0], [-2.5, -2.5]] as const) g.lineTo(x, y);
  g.fill();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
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

  const time = { value: 0 };
  const word = new Group();
  const gap = 75;
  const total = PLUS_GLYPHS.reduce((sum, glyph) => sum + glyph.advance + gap, -gap);
  const material = goldMaterial(time, total / 2);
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

  const sparkle = sparkleTexture();
  const sparks = [[-0.42, 190, 0], [0.04, 250, 1.3], [0.4, -120, 2.5]].map(([x, y, delay]) => {
    const spark = new Sprite(new SpriteMaterial({ map: sparkle, blending: AdditiveBlending, depthTest: false, transparent: true }));
    spark.position.set(x! * total, y!, 320);
    spark.userData['delay'] = delay;
    scene.add(spark);
    return spark;
  });

  // La cámara encuadra la palabra a lo ancho, algo desde arriba para que se vea el grosor.
  const fov = 20;
  const camera = new PerspectiveCamera(fov, width / height, 1, 100000);
  const distance = (total * 1.12) / 2 / (Math.tan((fov * Math.PI) / 360) * camera.aspect);
  camera.position.set(total * 0.08, distance * 0.2, distance);
  camera.lookAt(0, 0, 0);

  return {
    /** `seconds` es el avance de la ola; `clock`, el tiempo que anima el brillo. */
    render(seconds: number, clock = 0) {
      time.value = clock;
      sparks.forEach(spark => {
        const flash = Math.max(0, Math.sin((clock + (spark.userData['delay'] as number)) * 1.7)) ** 10;
        spark.scale.setScalar(Math.max(0.001, flash * 620));
        spark.material.rotation = clock * 0.6;
      });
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
      sparks.forEach(spark => spark.material.dispose());
      sparkle.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
