import { useState, useSyncExternalStore } from 'react';
import MetallicPaint from './MetallicPaint';
import logo from './panda-negro.svg';

const watchTheme = (change: () => void) => {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};
const isLight = () => document.documentElement.getAttribute('data-theme') === 'light';

export default function PandaNegroMark() {
  const lightMode = useSyncExternalStore(watchTheme, isLight, () => false);
  const [webgl] = useState(() => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window);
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
          // Se dibuja a ~500 px y se reduce: a tamaño real el material se ve borroso.
          dpr={6}
        />
      ) : (
        <img src={logo} alt="" />
      )}
    </div>
  );
}
