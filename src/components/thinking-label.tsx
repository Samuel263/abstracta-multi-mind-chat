import { t } from '@/lib/i18n';
/** «Pensando…» con la misma ola que recorre «Buscando…». La copia va en CSS para no repetir el texto. */
export function ThinkingLabel() {
  return <span className="search-status thinking-label">{t("Pensando…")}<span className="search-wave" data-text={t('Pensando…')} aria-hidden="true" /></span>;
}
