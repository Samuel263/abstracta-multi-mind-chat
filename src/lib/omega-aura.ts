/** "omega" como aura: letras gruesas con manchas de color en movimiento que se derriten hacia abajo. */
export const AURA_FONT = '900 100px "Inter Tight"';

const VERTEX = `attribute vec2 p; varying vec2 uv; void main() { uv = p * 0.5 + 0.5; uv.y = 1.0 - uv.y; gl_Position = vec4(p, 0.0, 1.0); }`;

// Las medidas van en píxeles CSS del lienzo, con el origen arriba a la izquierda.
const FRAGMENT = `
precision mediump float;
uniform sampler2D uText;
uniform vec2 uSize;
uniform float uBase;
uniform vec2 uG; // franja horizontal de la «g»
uniform float uTime;
varying vec2 uv;

float ink(vec2 p) { return texture2D(uText, p / uSize).a; }

vec3 ramp(float d) {
  vec3 c = mix(vec3(1.0, 0.47, 0.07), vec3(1.0, 0.09, 0.27), smoothstep(0.04, 0.38, d));
  c = mix(c, vec3(0.84, 0.20, 0.76), smoothstep(0.42, 0.70, d));
  return mix(c, vec3(0.31, 0.46, 1.0), smoothstep(0.70, 0.96, d));
}

void main() {
  vec2 p = uv * uSize;
  float t = uTime;
  // Cuánto se ha derretido este punto: nada arriba, del todo bajo la línea base.
  // La «g» se derrite más abajo, o perdería la cola y parecería una «q».
  float g = smoothstep(uG.x - 0.5, uG.x + 0.5, p.x) * (1.0 - smoothstep(uG.y - 0.5, uG.y + 0.5, p.x));
  float melt = smoothstep(uBase - 13.0 + g * 14.0, uBase + 3.0 + g * 9.0, p.y);

  // Estela: la tinta de arriba arrastrada hacia abajo, cada vez más tenue y ancha.
  float trail = 0.0, total = 0.0;
  for (int i = 0; i < 18; i++) {
    float k = float(i);
    float w = 1.0 - k / 20.0;
    vec2 q = p + vec2(0.0, -k * 0.95);
    float spread = melt * (1.0 + k * 0.12);
    trail += (ink(q) * 2.0 + ink(q - vec2(spread, 0.0)) + ink(q + vec2(spread, 0.0))) * 0.25 * w;
    total += w;
  }
  trail = min(1.0, trail / total * 2.5) * (1.0 - smoothstep(uBase - 1.0, uBase + 17.0, p.y));

  float sharp = ink(p);
  float alpha = mix(sharp, trail, melt);

  // Manchas de color: naranja en el centro, rojo alrededor y azul en los extremos.
  float x = (uv.x - 0.5) * 2.4;
  float wave = sin(x * 3.1 + t * 0.9) * 0.14 + sin(p.y * 0.17 - t * 1.3 + x * 2.0) * 0.12;
  float d = abs(x - sin(t * 0.55) * 0.2) + wave;
  vec3 color = ramp(d);
  float blue = exp(-8.0 * pow(x + 0.72 + sin(t * 0.7) * 0.12, 2.0)) * (1.0 - smoothstep(uBase - 12.0, uBase - 2.0, p.y));
  color = mix(color, vec3(0.33, 0.50, 1.0), blue);

  // Filo rosado y luminoso en el borde superior de las letras.
  float rim = clamp(sharp - ink(p + vec2(0.0, -1.1)), 0.0, 1.0) * (1.0 - melt);
  color = mix(color, vec3(1.0, 0.62, 0.95), rim * 0.65);
  color *= 1.0 - melt * smoothstep(uBase, uBase + 16.0, p.y) * 0.5;

  gl_FragColor = vec4(color * alpha, alpha);
}`;

/** Devuelve `null` si no hay WebGL. */
export function createAura(canvas: HTMLCanvasElement, width: number, height: number) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const ratio = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const base = height * 0.58;

  // La palabra se dibuja una vez en un lienzo 2D y el shader la usa como máscara.
  const mask = document.createElement('canvas');
  mask.width = canvas.width;
  mask.height = canvas.height;
  const pen = mask.getContext('2d');
  if (!pen) return null;
  pen.scale(ratio, ratio);
  pen.font = AURA_FONT;
  pen.letterSpacing = '-3.5px';
  const size = (100 * (width - 8)) / pen.measureText('omega').width;
  pen.font = AURA_FONT.replace('100px', `${size}px`);
  pen.letterSpacing = `${-size * 0.035}px`;
  pen.textAlign = 'center';
  pen.fillStyle = '#fff';
  pen.fillText('omega', width / 2, base);

  const total = pen.measureText('omega').width;
  const left = (width - total) / 2;
  const gStart = left + pen.measureText('ome').width;
  const gEnd = left + pen.measureText('omeg').width;

  const program = gl.createProgram()!;
  const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const).map(([type, source]) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(gl.getUniformLocation(program, 'uSize'), width, height);
  gl.uniform1f(gl.getUniformLocation(program, 'uBase'), base);
  gl.uniform2f(gl.getUniformLocation(program, 'uG'), gStart, gEnd);
  const time = gl.getUniformLocation(program, 'uTime');

  return {
    render(seconds: number) {
      gl.uniform1f(time, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      shaders.forEach(shader => gl.deleteShader(shader));
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
