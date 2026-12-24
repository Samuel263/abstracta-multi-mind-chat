import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { LANGUAGES, setLang, t, useLang } from '@/lib/i18n';

export function LanguageDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const current = useLang();
  const [query, setQuery] = useState('');
  const plain = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const matches = LANGUAGES.filter(item => plain(`${item.name} ${item.english}`).includes(plain(query.trim())));
  return <Dialog.Root open={open} onOpenChange={value => { setQuery(''); onOpenChange(value); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="lang-overlay" />
      <Dialog.Content className="lang-dialog" aria-describedby={undefined}>
        <div className="lang-head"><Dialog.Title>{t('Elige tu idioma')}</Dialog.Title><Dialog.Close aria-label={t('Cerrar')}>✕</Dialog.Close></div>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Buscar idiomas')} aria-label={t('Buscar idiomas')} />
        <div className="lang-grid">{matches.map(item => <button key={item.id} type="button" lang={item.id} aria-pressed={item.id === current} onClick={() => { onOpenChange(false); setLang(item.id); }}><span>{item.name}</span><small>{item.english}</small></button>)}</div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
