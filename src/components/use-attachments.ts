import { t } from '@/lib/i18n';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { MAX_IMAGES, MAX_INLINE_CHARS } from '@/lib/attachments';
import { toAttachment } from '@/lib/attachments-client';
import { alerts } from '@/lib/toast';

const hasFiles = (event: { dataTransfer: DataTransfer | null }) => !!event.dataTransfer?.types.includes('Files');

/** Imágenes pendientes de enviar: selector del botón +, arrastrar y soltar, y pegar. */
export function useAttachments(blocked = '') {
  const [images, setImages] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const current = useRef(images);
  current.current = images;
  // `blocked` trae el motivo cuando el modelo elegido no admite imágenes.
  const reason = useRef(blocked);
  reason.current = blocked;

  async function add(files: Iterable<File>) {
    if (reason.current) { alerts.warning(reason.current); return; }
    for (const file of files) {
      try {
        const next = await toAttachment(file);
        const total = current.current.reduce((sum, item) => sum + item.length, next.length);
        if (current.current.length >= MAX_IMAGES) throw new Error(t(`Puedes adjuntar hasta ${MAX_IMAGES} imágenes.`));
        if (total > MAX_INLINE_CHARS) throw new Error(t('Las imágenes juntas pesan demasiado.'));
        current.current = [...current.current, next];
        setImages(current.current);
      } catch (failure) { alerts.error(failure instanceof Error ? failure.message : t('No se pudo adjuntar la imagen.')); }
    }
  }

  // Soltar un archivo fuera de la zona no debe hacer que el navegador lo abra.
  useEffect(() => {
    const block = (event: globalThis.DragEvent) => { if (hasFiles(event)) event.preventDefault(); };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => { window.removeEventListener('dragover', block); window.removeEventListener('drop', block); };
  }, []);

  const dropHandlers = {
    onDragEnter: (event: DragEvent) => { if (!hasFiles(event)) return; event.preventDefault(); depth.current += 1; setDragging(true); },
    onDragOver: (event: DragEvent) => { if (hasFiles(event)) event.preventDefault(); },
    onDragLeave: (event: DragEvent) => { if (!hasFiles(event)) return; depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false); },
    onDrop: (event: DragEvent) => { if (!hasFiles(event)) return; event.preventDefault(); depth.current = 0; setDragging(false); void add(Array.from(event.dataTransfer.files)); },
  };

  return {
    images, dragging, add, dropHandlers,
    remove: (index: number) => { current.current = current.current.filter((_, i) => i !== index); setImages(current.current); },
    set: (next: string[]) => { current.current = next; setImages(next); },
  };
}
