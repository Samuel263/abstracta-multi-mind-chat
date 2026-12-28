import { useSyncExternalStore } from 'react';

const watchTheme = (change: () => void) => {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};
const isLight = () => document.documentElement.getAttribute('data-theme') === 'light';

export const useLightTheme = () => useSyncExternalStore(watchTheme, isLight, () => false);
