import { supabase } from '@/integrations/supabase/client';
import { ACCEPTED_TYPES } from './attachments';

const BUCKET = 'attachments';
const MAX_INPUT = 20 * 1024 * 1024;
const MAX_SIDE = 1280;

/** Reduce la imagen y la convierte a JPEG (data URL) antes de enviarla. */
export async function toAttachment(file: File): Promise<string> {
  if (!ACCEPTED_TYPES.includes(file.type)) throw new Error('Solo se pueden adjuntar imágenes JPG, PNG, WebP o GIF.');
  if (file.size > MAX_INPUT) throw new Error('La imagen no puede superar los 20 MB.');
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la imagen.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

/** Sube al bucket privado; si no existe (falta supabase/attachments.sql), devuelve la data URL. */
export async function storeAttachment(userId: string, dataUrl: string): Promise<string> {
  try {
    const path = `${userId}/${crypto.randomUUID()}.jpg`;
    const blob = await (await fetch(dataUrl)).blob();
    const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
    return error ? dataUrl : path;
  } catch { return dataUrl; }
}

export async function attachmentUrl(ref: string): Promise<string | null> {
  if (ref.startsWith('data:')) return ref;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(ref, 3600);
  return data?.signedUrl ?? null;
}
