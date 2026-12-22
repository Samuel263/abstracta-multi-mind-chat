export const canCapture = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

/** Pide al navegador una pantalla o ventana y devuelve un fotograma. `null` si se cancela. */
export async function captureScreen(): Promise<File | null> {
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true }); }
  catch (error) { if (error instanceof DOMException && error.name === 'NotAllowedError') return null; throw new Error('No se pudo capturar la pantalla.'); }
  try {
    const video = document.createElement('video');
    video.muted = true; video.srcObject = stream;
    await video.play();
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No se pudo capturar la pantalla.');
    return new File([blob], 'captura.png', { type: 'image/png' });
  } finally { stream.getTracks().forEach(track => track.stop()); }
}
