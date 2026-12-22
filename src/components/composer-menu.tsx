import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { Brain, Camera, Check, Globe, Upload } from 'lucide-react';
import { modelStore } from '@/lib/model-store';
import { modelFeatures, type ModelFeatures } from '@/lib/model-features';
import { canCapture, captureScreen } from '@/lib/screenshot';
import { settingsStore } from '@/lib/settings-store';
import { alerts } from '@/lib/toast';
import { useSettings } from './settings-dialog';

const NONE: ModelFeatures = { web: false, reasoning: false };

function useModelFeatures() {
  const snapshot = useSyncExternalStore(modelStore.subscribe, modelStore.getSnapshot, modelStore.getSnapshot);
  const model = snapshot.models.find(item => item.id === snapshot.selectedId);
  const key = model ? `${model.provider}:${model.modelId}` : '';
  const [found, setFound] = useState<{ key: string; features: ModelFeatures } | null>(null);
  useEffect(() => {
    if (!model) return;
    let alive = true;
    void modelFeatures(model.provider, model.modelId).then(features => { if (alive) setFound({ key, features }); });
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return key && found?.key === key ? found.features : NONE;
}

interface Props { vision: boolean; onUpload: () => void; onCapture: (file: File) => void; children: (active: boolean) => ReactNode }

/** Menú del botón +: solo muestra lo que el modelo elegido sabe hacer. */
export function ComposerMenu({ vision, onUpload, onCapture, children }: Props) {
  const features = useModelFeatures();
  const { settings } = useSettings();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (vision && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'u') { event.preventDefault(); onUpload(); }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [vision, onUpload]);

  async function capture() {
    try { const file = await captureScreen(); if (file) onCapture(file); }
    catch (error) { alerts.error(error instanceof Error ? error.message : 'No se pudo capturar la pantalla.'); }
  }
  const toggle = (key: 'webSearch' | 'reasoning', label: string, icon: ReactNode) => (
    <Menu.CheckboxItem className="acc-item" checked={settings[key]} onCheckedChange={on => settingsStore.update({ [key]: on })}>
      {icon}<span>{label}</span><Menu.ItemIndicator><Check size={15} aria-hidden="true" /></Menu.ItemIndicator>
    </Menu.CheckboxItem>
  );
  const hasToggles = features.web || features.reasoning;

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>{children((features.web && settings.webSearch) || (features.reasoning && settings.reasoning))}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="acc-menu" side="top" align="start" sideOffset={8} collisionPadding={12}>
          {vision && <Menu.Item className="acc-item" onSelect={onUpload}><Upload size={15} aria-hidden="true" /><span>Subir</span><kbd>Ctrl+U</kbd></Menu.Item>}
          {vision && canCapture() && <Menu.Item className="acc-item" onSelect={() => void capture()}><Camera size={15} aria-hidden="true" /><span>Tomar captura de pantalla</span></Menu.Item>}
          {vision && hasToggles && <Menu.Separator className="acc-sep" />}
          {features.web && toggle('webSearch', 'Búsqueda web', <Globe size={15} aria-hidden="true" />)}
          {features.reasoning && toggle('reasoning', 'Razonamiento', <Brain size={15} aria-hidden="true" />)}
          {!vision && !hasToggles && <Menu.Label className="acc-email">Este modelo no tiene opciones extra</Menu.Label>}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
