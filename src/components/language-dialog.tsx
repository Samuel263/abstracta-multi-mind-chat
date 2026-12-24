import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { settingsStore } from '@/lib/settings-store';
import { LANGUAGES, setLang, t, useLang, type Lang } from '@/lib/i18n';

export function LanguageDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const current = useLang();
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  // El idioma se aplica cuando termina la animación de cierre: al cambiarlo se vuelve a montar la app.
  const pending = useRef<Lang | null>(null);
  // Se guarda en la cuenta antes de cambiar: al volver a montar la app se leen de nuevo los ajustes.
  async function choose(next: Lang) {
    settingsStore.update({ language: next });
    await settingsStore.saveNow();
    setLang(next);
  }
  const plain = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const matches = LANGUAGES.filter(item => plain(`${item.name} ${item.english}`).includes(plain(query.trim())));
  return <Dialog.Root open={open} onOpenChange={value => { setQuery(''); onOpenChange(value); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="amd-overlay" />
      <Dialog.Content className="lang" aria-describedby={undefined}
        onOpenAutoFocus={event => { event.preventDefault(); input.current?.focus(); }}
        onCloseAutoFocus={event => { event.preventDefault(); const next = pending.current; pending.current = null; if (next) void choose(next); requestAnimationFrame(() => document.querySelector<HTMLElement>('.acc-btn')?.focus()); }}>
        <div className="lang-head">
          <Dialog.Title className="lang-title">{t('Elige tu idioma')}</Dialog.Title>
          <Dialog.Close className="lang-x" aria-label={t('Cerrar')}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></Dialog.Close>
        </div>
        <label className="lang-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={input} value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Buscar idiomas')} aria-label={t('Buscar idiomas')} autoComplete="off" />
        </label>
        <div className="lang-grid">
          {matches.map(item => <button key={item.id} type="button" className="lang-opt" lang={item.id} aria-pressed={item.id === current} onClick={() => { pending.current = item.id; setQuery(''); onOpenChange(false); }}><span>{item.name}</span><small>{item.english}</small></button>)}
          {!matches.length && <p className="lang-empty">{t('Ningún idioma coincide con tu búsqueda.')}</p>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
