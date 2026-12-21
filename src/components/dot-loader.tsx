/** Cuadrícula 3×3 cuyos puntos se oscurecen en espiral: borde en sentido horario y luego el centro. */
const ORDER = [0, 1, 2, 7, 8, 3, 6, 5, 4];

export function DotLoader() {
  return (
    <span className="dot-loader" role="status" aria-label="Generando respuesta">
      {ORDER.map((step, index) => <i key={index} style={{ animationDelay: `${step * 0.11 - 1.2}s` }} />)}
    </span>
  );
}
