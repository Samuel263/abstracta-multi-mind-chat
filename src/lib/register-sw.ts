/** Solo en producción y fuera de iframes, para no dejar cachés en el editor o la vista previa. */
export function registerServiceWorker(production: boolean = import.meta.env.PROD) {
  if (!production || !('serviceWorker' in navigator) || window.self !== window.top) return;
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}
