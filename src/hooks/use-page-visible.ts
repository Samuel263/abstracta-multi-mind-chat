import { useSyncExternalStore } from 'react';

function subscribe(change: () => void) {
  document.addEventListener('visibilitychange', change);
  return () => document.removeEventListener('visibilitychange', change);
}

/** Cierto mientras la pestaña está a la vista. */
export const usePageVisible = () => useSyncExternalStore(subscribe, () => document.visibilityState === 'visible', () => false);
