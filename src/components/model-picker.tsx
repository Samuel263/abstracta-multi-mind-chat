import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import * as Popover from '@radix-ui/react-popover';
import type { ModelOption, ProviderId } from '@/lib/model-providers';
import { ProviderLogo } from './provider-logo';

const MAX_VISIBLE = 200;

interface Props {
  provider: ProviderId;
  models: ModelOption[];
  value: string | null;
  onChange: (model: ModelOption) => void;
  /** id del texto que rotula el campo. */
  labelledBy?: string;
  disabled?: boolean;
}

/** Campo desplegable de modelos: al pulsarlo se abre la lista con buscador integrado. */
export function ModelPicker({ provider, models, value, onChange, labelledBy, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const content = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const listId = useId();

  const selected = models.find(model => model.id === value) ?? null;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? models.filter(model => model.id.toLowerCase().includes(needle) || model.label.toLowerCase().includes(needle)) : models;
  }, [models, query]);

  function toggle(next: boolean) { setOpen(next); if (!next) setQuery(''); }
  function pick(model: ModelOption) { onChange(model); toggle(false); }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const options = Array.from(content.current?.querySelectorAll<HTMLElement>('.amd-opt') ?? []);
    const index = options.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'ArrowDown') { event.preventDefault(); (options[index + 1] ?? options[0])?.focus(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); if (index <= 0) search.current?.focus(); else options[index - 1]?.focus(); }
    else if (event.key === 'Enter' && document.activeElement === search.current) {
      event.preventDefault();
      const first = filtered[0];
      if (first) pick(first);
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={toggle}>
      <Popover.Trigger asChild>
        <button
          type="button"
          role="combobox"
          className="amd-input amd-select"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-labelledby={labelledBy}
          disabled={disabled}
        >
          {selected
            ? <><ProviderLogo provider={provider} size={18} /><span className="amd-select-t">{selected.label}</span></>
            : <span className="amd-select-t amd-select-ph">Selecciona un modelo</span>}
          <svg className="amd-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          ref={content}
          className="amd-pop"
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onKeyDown={onKeyDown}
          // El diálogo bloquea la rueda fuera de su contenido: se deja pasar dentro de la lista.
          onWheel={event => event.stopPropagation()}
          onTouchMove={event => event.stopPropagation()}
          onOpenAutoFocus={event => { event.preventDefault(); search.current?.focus(); }}
        >
          <div className="amd-drop-search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
            <input ref={search} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar modelo…" aria-label="Buscar modelo" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
          </div>
          <div className="amd-list" id={listId} role="listbox" tabIndex={-1} aria-label="Modelos disponibles">
            {filtered.slice(0, MAX_VISIBLE).map(model => (
              <button key={model.id} type="button" role="option" aria-selected={value === model.id} className={`amd-opt${value === model.id ? ' sel' : ''}`} onClick={() => pick(model)}>
                <ProviderLogo provider={provider} size={18} /><span className="amd-opt-t"><span>{model.label}</span>{model.label !== model.id && <small>{model.id}</small>}</span>
                <svg className="amd-ck" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
              </button>
            ))}
            {!filtered.length && <p className="amd-empty">Ningún modelo coincide con tu búsqueda.</p>}
            {filtered.length > MAX_VISIBLE && <p className="amd-empty">Mostrando {MAX_VISIBLE} de {filtered.length}. Sigue escribiendo para afinar.</p>}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
