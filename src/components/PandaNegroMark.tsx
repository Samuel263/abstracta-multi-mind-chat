import { useState, useSyncExternalStore } from 'react';
import { settingsStore } from '@/lib/settings-store';
import { useLightTheme } from '@/hooks/use-light-theme';
import { IceLogo } from './IceLogo';
import MetallicPaint from './MetallicPaint';
import logo from './panda-negro.svg';

export default function PandaNegroMark() {
  const lightMode = useLightTheme();
  const [webgl] = useState(() => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window);
  const ice = useSyncExternalStore(
    settingsStore.subscribe,
    () => settingsStore.get().seasonalTouches,
    () => false,
  );
  if (webgl && ice) return <IceLogo key={String(lightMode)} />;
  return (
    <div className="panda-mark">
      {webgl ? (
        <MetallicPaint
          imageSrc={logo}
          density={2.6}
          dispersion={0.45}
          distortion={0.22}
          edgeBend={0.92}
          scale={1}
          lightMode={lightMode}
          // Un píxel del lienzo por píxel de pantalla: reducir más genera dientes de sierra.
          dpr={window.devicePixelRatio || 2}
        />
      ) : (
        <img src={logo} alt="" />
      )}
    </div>
  );
}
