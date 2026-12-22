/**
 * Hueco grabado alrededor de "PLUS": sigue la forma de las letras con la misma geometría
 * que usa MetallicPaint (texto a 320 px con 12 % de margen, ajustado y centrado en la caja).
 */
export function drawEngraving(context: CanvasRenderingContext2D, width: number, height: number, ratio: number) {
  const size = 320;
  context.font = `800 ${size}px Unbounded, sans-serif`;
  context.textBaseline = 'alphabetic';
  const metrics = context.measureText('PLUS');
  const ascent = metrics.actualBoundingBoxAscent || size * 0.8;
  const descent = metrics.actualBoundingBoxDescent || size * 0.2;
  const left = metrics.actualBoundingBoxLeft || 0;
  const right = metrics.actualBoundingBoxRight || metrics.width;
  const pad = size * 0.12;
  const sourceWidth = Math.ceil(left + right + pad * 2);
  const sourceHeight = Math.ceil(ascent + descent + pad * 2);
  const fit = Math.min(width / sourceWidth, height / sourceHeight);
  const border = (2.2 * ratio) / fit; // ancho del hueco, en unidades del texto
  const lip = Math.max(0.55 * ratio, 0.7) / fit; // canto iluminado / en sombra

  context.clearRect(0, 0, width, height);
  context.save();
  context.translate((width - sourceWidth * fit) / 2, (height - sourceHeight * fit) / 2);
  context.scale(fit, fit);
  context.lineJoin = 'round';
  context.lineWidth = border * 2;
  const paint = (offset: number, color: string) => {
    context.fillStyle = context.strokeStyle = color;
    context.strokeText('PLUS', pad + left + offset, pad + ascent + offset);
    context.fillText('PLUS', pad + left + offset, pad + ascent + offset);
  };
  paint(lip, 'rgba(255,238,205,.5)'); // el canto inferior recibe la luz
  paint(-lip, '#000'); // el canto superior queda en sombra
  paint(0, '#000');
  // Fondo del hueco: se pinta solo sobre lo ya dibujado y desplazado, dejando sombra arriba y a la izquierda.
  context.globalCompositeOperation = 'source-atop';
  context.shadowColor = '#070605';
  context.shadowBlur = 1.2 * ratio;
  context.shadowOffsetX = 1000 * ratio;
  context.fillStyle = context.strokeStyle = '#070605';
  context.lineWidth = Math.max(0, border * 2 - lip * 2);
  const x = pad + left + lip - (1000 * ratio) / fit, y = pad + ascent + lip * 1.6;
  context.strokeText('PLUS', x, y);
  context.fillText('PLUS', x, y);
  context.restore();
}
