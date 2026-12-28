import { useSyncExternalStore, type InputHTMLAttributes } from 'react';
import KeyReveal from './KeyReveal';

const watchTheme = (change: () => void) => {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};
const isLight = () => document.documentElement.getAttribute('data-theme') === 'light';

const DARK = { background: '#19191b', color: '#fafafa', accent: '#91dfbf' };
const LIGHT = { background: '#f4f4f5', color: '#18181b', accent: '#16855f' };

/** Campo de API key con el aspecto de KeyReveal, en claro y oscuro. */
export function ApiKeyField({ value, ...inputProps }: InputHTMLAttributes<HTMLInputElement> & { value: string }) {
  const theme = useSyncExternalStore(watchTheme, isLight, () => false) ? LIGHT : DARK;
  return (
    <KeyReveal
      {...theme}
      value={value}
      inputProps={inputProps}
      label="API key"
      mode="hold"
      hideAfter={5000}
      prefix={3}
      suffix={4}
      width="100%"
      radius={18}
      stagger={16}
      showIcon
      copyable
      disabled={inputProps.disabled ?? false}
    />
  );
}
