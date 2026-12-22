import { useEffect, useState, useSyncExternalStore } from 'react';
import { modelStore } from '@/lib/model-store';
import { detectVision, guessVision } from '@/lib/model-vision';

/** Si el modelo elegido admite imágenes. Sin modelo no se bloquea nada: enviar ya pide agregar uno. */
export function useVision() {
  const snapshot = useSyncExternalStore(modelStore.subscribe, modelStore.getSnapshot, modelStore.getSnapshot);
  const model = snapshot.models.find(item => item.id === snapshot.selectedId);
  const key = model ? `${model.provider}:${model.modelId}` : '';
  const [found, setFound] = useState<{ key: string; vision: boolean } | null>(null);
  useEffect(() => {
    if (!model) return;
    let alive = true;
    void detectVision(model.provider, model.modelId).then(vision => { if (alive) setFound({ key, vision }); });
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const supported = !model || (found?.key === key ? found.vision : guessVision(model.provider, model.modelId));
  return { supported, name: model?.name ?? '' };
}
