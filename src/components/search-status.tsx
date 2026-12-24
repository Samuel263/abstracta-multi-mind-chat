import { t } from '@/lib/i18n';
import { useEffect, useState } from 'react';

// Meridianos de la cara visible: de un borde al otro siguiendo el seno del giro.
const FRAMES = Array.from({ length: 13 }, (_, step) => {
  const x = 9 * Math.sin(-Math.PI / 2 + (step * Math.PI) / 12);
  const control = (12 + (x * 4) / 3).toFixed(2);
  return `M12 3C${control} 3 ${control} 21 12 21`;
});
const MERIDIANS = 4;
const TURN_SECONDS = 2.4;

/** Globo que gira sobre su eje inclinado. */
function Globe({ still }: { still: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <g transform="rotate(-18 12 12)">
        {/* Sombra lateral que da el volumen. */}
        <path d="M12 3a9 9 0 0 1 0 18c3.2-2 4.8-5 4.8-9S15.2 5 12 3Z" fill="currentColor" stroke="none" opacity=".18" />
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12c2.2 2 5.2 3 9 3s6.8-1 9-3" />
        {Array.from({ length: MERIDIANS }, (_, index) => {
          const delay = (index * TURN_SECONDS) / MERIDIANS;
          return still
            ? <path key={index} d={FRAMES[1 + index * 3]} />
            : (
              <path key={index} d={FRAMES[0]} opacity="0">
                <animate attributeName="d" values={FRAMES.join(';')} dur={`${TURN_SECONDS}s`} begin={`-${delay}s`} repeatCount="indefinite" />
                {/* Aparece y se esconde por los bordes. */}
                <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.12;.88;1" dur={`${TURN_SECONDS}s`} begin={`-${delay}s`} repeatCount="indefinite" />
              </path>
            );
        })}
      </g>
    </svg>
  );
}

/** «Buscando …» mientras la IA consulta la web; una ola más oscura recorre icono y texto. */
export function SearchStatus({ query }: { query: string }) {
  const [still, setStill] = useState(false);
  useEffect(() => { setStill(!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches); }, []);
  const label = query ? t(`Buscando ${query}`) : t('Buscando en la web');
  const row = (hidden: boolean) => (
    <span className={hidden ? 'search-row search-wave' : 'search-row'} aria-hidden={hidden || undefined}>
      <Globe still={still} />
      <span className="search-text">{label}</span>
    </span>
  );
  // La capa de la ola es una copia oscura encima, visible solo por una franja que avanza.
  return <div role="status" className="search-status">{row(false)}{row(true)}</div>;
}
