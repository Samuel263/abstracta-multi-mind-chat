// Credentials never leave server handlers. Bind ciphertext to its owner and model.
async function encryptionKey() {
  const secret = process.env['MODEL_CREDENTIAL_SECRET'];
  if (!secret) throw new Error('No se pudo acceder al almacenamiento seguro de modelos.');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
function base64(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)); }
export async function encryptModelKey(value: string, owner: string, id: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(`${owner}:${id}`) }, await encryptionKey(), new TextEncoder().encode(value));
  return `v1.${base64(iv)}.${base64(new Uint8Array(ciphertext))}`;
}
export async function decryptModelKey(value: string, owner: string, id: string) {
  try {
    const [version, rawIv, rawText] = value.split('.');
    if (version !== 'v1' || !rawIv || !rawText) throw new Error();
    const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const decoded = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(rawIv), additionalData: new TextEncoder().encode(`${owner}:${id}`) }, await encryptionKey(), bytes(rawText));
    return new TextDecoder().decode(decoded);
  } catch { throw new Error('No se pudo abrir la credencial del modelo. Elimina el modelo y vuelve a conectarlo.'); }
}
