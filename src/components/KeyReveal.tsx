/* KeyReveal de React Bits (https://reactbits.dev) · © David Haz · MIT + Commons Clause. Adaptado: el texto es un campo editable. */
'use client';
// @ts-nocheck -- código de terceros; no cumple el modo estricto del repo.
import { useEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes } from 'react';
import { t } from '@/lib/i18n';
import { motion, useReducedMotion, AnimatePresence } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Key01Icon, ViewIcon, ViewOffIcon, Copy01Icon, Tick02Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import './KeyReveal.css';

export interface KeyRevealProps {
  value?: string;
  /** Atributos del campo (id, placeholder, onChange…). */
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  label?: string;
  mode?: 'hold' | 'toggle';
  hideAfter?: number;
  prefix?: number;
  suffix?: number;
  copyable?: boolean;
  showIcon?: boolean;
  onCopy?: () => void;
  onCopyError?: (error: unknown) => void;
  disabled?: boolean;
  width?: number | string;
  radius?: number;
  background?: string;
  color?: string;
  accent?: string;
  stagger?: number;
  className?: string;
}

export default function KeyReveal({
  value = '',
  inputProps = {},
  label = 'API key',
  mode = 'hold',
  hideAfter = 5000,
  prefix = 3,
  suffix = 4,
  copyable = true,
  showIcon = true,
  onCopy,
  onCopyError,
  disabled = false,
  width = 352,
  radius = 18,
  background = '#19191b',
  color = '#fafafa',
  accent = '#91dfbf',
  stagger = 16,
  className = ''
}: KeyRevealProps) {
  const reduce = useReducedMotion();
  const [exposed, setExposed] = useState(false);
  const [scroll, setScroll] = useState(0);
  const [focused, setFocused] = useState(false);
  const [message, setMessage] = useState('');
  const key = useRef<string | null>(null);
  const pointer = useRef<number | null>(null);
  const copies = useRef({ serial: 0 });
  const locked = disabled || !value;
  const visible = exposed && !locked;
  const hide = () => {
    key.current = null;
    pointer.current = null;
    setExposed(false);
  };
  useEffect(() => {
    hide();
    setMessage('');
    const requests = copies.current;
    window.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', hide);
    return () => {
      requests.serial++;
      window.removeEventListener('blur', hide);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [mode, locked]);
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(hide, Math.max(300, hideAfter));
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    window.addEventListener('keydown', escape);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', escape);
    };
  }, [visible, hideAfter]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 1400);
    return () => clearTimeout(timer);
  }, [message]);

  const copy = async () => {
    if (locked) return;
    const request = ++copies.current.serial;
    setMessage('');
    try {
      await navigator.clipboard.writeText(value);
    } catch (error) {
      if (copies.current.serial === request) {
        setMessage('failed');
        onCopyError?.(error);
      }
      return;
    }
    if (copies.current.serial === request) {
      setMessage('copied');
      onCopy?.();
    }
  };
  const chars = Array.from(value);
  const start = Math.min(Math.max(0, Math.floor(prefix)), Math.max(0, chars.length - 1));
  const end = Math.max(start + 1, chars.length - Math.max(0, Math.floor(suffix)));
  // Sin foco, una key larga se abrevia para que se vean el principio y el final.
  const compact = !focused && !visible && chars.length > 24;
  const shown = compact ? [...chars.slice(0, start), ...Array(16).fill(''), ...chars.slice(end)] : chars;
  const shownEnd = compact ? start + 16 : end;
  const title = visible ? t('Ocultar API key') : t('Mostrar API key');
  return (
    <div
      className={`key-reveal${className ? ` ${className}` : ''}`}
      data-disabled={disabled}
      style={
        {
          width,
          borderRadius: radius,
          background,
          color,
          '--kr-accent': accent,
          '--kr-button': `${Math.max(6, radius - 7)}px`
        } as CSSProperties
      }
    >
      {showIcon && (
        <motion.span
          aria-hidden="true"
          className="key-reveal__icon"
          animate={{
            rotate: visible && !reduce ? -12 : 0,
            color: visible ? accent : color,
            opacity: visible ? 1 : 0.6
          }}
          transition={{ duration: reduce ? 0 : 0.18 }}
        >
          <HugeiconsIcon icon={Key01Icon} size={19} strokeWidth={1.8} />
        </motion.span>
      )}
      <span className="key-reveal__text">
        <span className="key-reveal__cells" aria-hidden="true" style={{ transform: `translateX(${compact ? 0 : -scroll}px)` }}>
        {shown.map((char, i) => {
          const secret = i >= start && i < shownEnd;
          const delay = reduce ? 0 : Math.min(0.3, ((i - start) * stagger) / 1000);
          return (
            <span className="key-reveal__cell" key={i}>
              {!secret ? (
                char
              ) : visible ? (
                <motion.span
                  key="digit"
                  className="key-reveal__digit"
                  initial={reduce ? false : { opacity: 0, y: 7, filter: 'blur(3px)', color: accent }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)', color }}
                  transition={{ duration: reduce ? 0 : 0.21, delay, ease: [0.18, 0.85, 0.25, 1] }}
                >
                  {char}
                </motion.span>
              ) : (
                <motion.span
                  className="key-reveal__dot"
                  key="dot"
                  initial={reduce ? false : { scale: 0.55 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.15, delay: delay * 0.45 }}
                />
              )}
            </span>
          );
        })}
        </span>
        <input
          {...inputProps}
          className="key-reveal__input"
          type={visible ? 'text' : 'password'}
          value={value}
          disabled={disabled}
          onFocus={e => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
          onScroll={e => setScroll(e.currentTarget.scrollLeft)}
          onSelect={e => setScroll(e.currentTarget.scrollLeft)}
        />
      </span>
      <button
        className="key-reveal__button"
        type="button"
        aria-label={title}
        aria-pressed={visible}
        disabled={locked}
        onPointerDown={e => {
          if (mode !== 'hold' || e.button !== 0 || !e.isPrimary || key.current) return;
          pointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setExposed(true);
        }}
        onPointerUp={e => {
          if (pointer.current === e.pointerId) hide();
        }}
        onPointerCancel={hide}
        onLostPointerCapture={e => {
          if (pointer.current === e.pointerId) hide();
        }}
        onContextMenu={e => e.preventDefault()}
        onBlur={hide}
        onKeyDown={e => {
          if (mode !== 'hold' || (e.key !== ' ' && e.key !== 'Enter')) return;
          e.preventDefault();
          if (!e.repeat && pointer.current === null) {
            key.current = e.key;
            setExposed(true);
          }
        }}
        onKeyUp={e => {
          if (mode === 'hold' && (e.key === ' ' || e.key === 'Enter')) {
            e.preventDefault();
            if (key.current === e.key) hide();
          }
        }}
        onClick={e => {
          if (mode === 'toggle' || e.detail === 0) setExposed(v => !v);
        }}
      >
        <AnimatePresence initial={false}>
          {visible && !reduce && (
            <motion.svg
              className="key-reveal__timer"
              aria-hidden="true"
              viewBox="0 0 36 36"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.rect
                x="1"
                y="1"
                width="34"
                height="34"
                rx={Math.max(5, Math.min(17, radius - 8))}
                fill="none"
                stroke={accent}
                strokeWidth="1.5"
                initial={{ pathLength: 1 }}
                animate={{ pathLength: 0 }}
                transition={{ duration: Math.max(0.3, hideAfter / 1000), ease: 'linear' }}
              />
            </motion.svg>
          )}
        </AnimatePresence>
        <motion.span
          className="key-reveal__icon"
          key={String(visible)}
          initial={reduce ? false : { scale: 0.8 }}
          animate={{ scale: 1 }}
          transition={{ duration: reduce ? 0 : 0.16 }}
        >
          <HugeiconsIcon icon={visible ? ViewOffIcon : ViewIcon} size={18} strokeWidth={1.85} />
        </motion.span>
      </button>
      {copyable && (
        <button
          type="button"
          className="key-reveal__button"
          disabled={locked}
          aria-label={t('Copiar API key')}
          onClick={copy}
        >
          <motion.span
            className="key-reveal__icon"
            key={message}
            initial={reduce ? false : { scale: 0.78, rotate: -12 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            style={{ color: message === 'copied' ? accent : undefined }}
          >
            <HugeiconsIcon
              icon={message === 'copied' ? Tick02Icon : message ? Cancel01Icon : Copy01Icon}
              size={17}
              strokeWidth={1.9}
            />
          </motion.span>
        </button>
      )}
      <span className="key-reveal__feedback" role="status">
        <AnimatePresence>
          {message && (
            <motion.span
              className="key-reveal__bubble"
              key={message}
              initial={{ opacity: 0, y: reduce ? 0 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : 4 }}
              transition={{ duration: reduce ? 0 : 0.15 }}
              style={{ background }}
            >
              {message === 'copied' ? t('API key copiada') : t('No se pudo copiar')}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}
