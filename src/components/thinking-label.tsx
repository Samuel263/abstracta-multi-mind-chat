/** «Pensando…» con la misma ola que recorre «Buscando…». La copia va en CSS para no repetir el texto. */
export function ThinkingLabel() {
  return <span className="search-status thinking-label">Pensando…<span className="search-wave" data-text="Pensando…" aria-hidden="true" /></span>;
}
