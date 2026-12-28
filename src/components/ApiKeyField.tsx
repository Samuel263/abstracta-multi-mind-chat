import { type InputHTMLAttributes } from 'react';
import { useLightTheme } from '@/hooks/use-light-theme';
import KeyReveal from './KeyReveal';

const DARK = { background: '#19191b', color: '#fafafa', accent: '#91dfbf' };
const LIGHT = { background: '#f4f4f5', color: '#18181b', accent: '#16855f' };

/** Campo de API key con el aspecto de KeyReveal, en claro y oscuro. */
export function ApiKeyField({ value, ...inputProps }: InputHTMLAttributes<HTMLInputElement> & { value: string }) {
  const theme = useLightTheme() ? LIGHT : DARK;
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
