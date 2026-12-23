import { supabase } from '@/integrations/supabase/client';

const BUCKET = 'avatars';
const KEY = 'abstract_avatar'; // ruta en el bucket, guardada en user_metadata
const SIZE = 256;
const MAX_INPUT = 10 * 1024 * 1024;

/** Foto de la cuenta de Google; solo se aceptan imágenes servidas por Google. */
function googlePhoto(metadata: Record<string, unknown>) {
  const value = metadata['avatar_url'] ?? metadata['picture'];
  return typeof value === 'string' && /^https:\/\/[\w-]+\.googleusercontent\.com\//.test(value) ? value : null;
}

export async function loadProfile() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('No se pudo cargar tu perfil.');
  const path = data.user.user_metadata[KEY] as string | undefined;
  return {
    id: data.user.id,
    email: data.user.email ?? '',
    path: path || null,
    // Manda la foto subida; `''` significa que el usuario la quitó; si no hay nada, la de Google.
    avatarUrl: path ? supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : path === '' ? null : googlePhoto(data.user.user_metadata),
  };
}

/** Recorte cuadrado centrado y reducción a JPEG pequeño antes de subir. */
async function toSquareJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la imagen.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('No se pudo procesar la imagen.'))), 'image/jpeg', 0.88));
}

async function saveAvatarPath(path: string) {
  const { error } = await supabase.auth.updateUser({ data: { [KEY]: path } });
  if (error) throw new Error('No se pudo guardar la foto en tu cuenta.');
}

export async function uploadAvatar(file: File) {
  if (!file.type.startsWith('image/')) throw new Error('Elige un archivo de imagen.');
  if (file.size > MAX_INPUT) throw new Error('La imagen no puede superar los 10 MB.');
  const current = await loadProfile();
  const path = `${current.id}/${Date.now()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, await toSquareJpeg(file), { contentType: 'image/jpeg' });
  if (error) throw new Error(`No se pudo subir la foto: ${error.message}`);
  await saveAvatarPath(path);
  if (current.path) await supabase.storage.from(BUCKET).remove([current.path]);
}

export async function removeAvatar() {
  const current = await loadProfile();
  // Cadena vacía y no `null`: así no reaparece la foto de Google.
  await saveAvatarPath('');
  if (current.path) await supabase.storage.from(BUCKET).remove([current.path]);
}
