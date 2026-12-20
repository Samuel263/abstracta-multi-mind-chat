/**
 * Versión en blanco y negro de un logo: pasa los colores a una escala de grises
 * oscura (los glifos negros se quedan negros) y conserva la transparencia.
 * Si el navegador no deja leer los píxeles, devuelve el logo tal cual.
 */
const cache = new Map<HTMLImageElement, Map<number, HTMLCanvasElement>>();

export function monoLogo(img: HTMLImageElement, size: number): CanvasImageSource {
  if (!img.complete || !img.naturalWidth) return img;
  let bySize = cache.get(img);
  const hit = bySize?.get(size);
  if (hit) return hit;
  try {
    const cv = document.createElement("canvas");
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    if (!ctx) return img;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const lum = 0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!;
      const v = 255 * Math.pow(lum / 255, 2.2);
      px[i] = px[i + 1] = px[i + 2] = v;
    }
    ctx.putImageData(data, 0, 0);
    if (!bySize) cache.set(img, (bySize = new Map()));
    bySize.set(size, cv);
    return cv;
  } catch {
    return img;
  }
}
