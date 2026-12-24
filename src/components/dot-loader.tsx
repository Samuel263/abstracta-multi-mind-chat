import { t } from '@/lib/i18n';
/** Cuadrícula 2×2 cuyos puntos se oscurecen girando en sentido horario. */
const ORDER = [0, 1, 3, 2];

export function DotLoader() {
  return (
    <span className="dot-loader" role="status" aria-label={t('Generando respuesta')}>
      {ORDER.map((step, index) => <i key={index} style={{ animationDelay: `${step * 0.3 - 1.2}s` }} />)}
    </span>
  );
}
