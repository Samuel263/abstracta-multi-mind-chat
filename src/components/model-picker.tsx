import { t } from '@/lib/i18n';
import { useId, useMemo, useState } from 'react';
import type { ModelOption, ProviderId } from '@/lib/model-providers';
import { Brain, Gift, Image, Wrench } from 'lucide-react';
import { guessVision } from '@/lib/model-vision';
import { ProviderLogo } from './provider-logo';
import { Dropdown, DropdownContent, DropdownEmpty, DropdownItem, DropdownList, DropdownSearch, DropdownTrigger } from './dropdown';

const MAX_VISIBLE = 200;

const BADGES = [
  { key: 'free', label: 'Gratis', Icon: Gift },
  { key: 'vision', label: 'Lee imágenes', Icon: Image },
  { key: 'tools', label: 'Usa herramientas', Icon: Wrench },
  { key: 'reasoning', label: 'Razonamiento', Icon: Brain },
] as const;

function badgesFor(provider: ProviderId, model: ModelOption) {
  // Si el proveedor no dice si lee imágenes, se deduce por el nombre (igual que al adjuntar).
  const flags = { ...model, vision: model.vision ?? guessVision(provider, model.id) };
  return BADGES.filter(badge => flags[badge.key]);
}

interface Props {
  provider: ProviderId;
  models: ModelOption[];
  value: string | null;
  onChange: (model: ModelOption) => void;
  /** id del texto que rotula el campo. */
  labelledBy?: string;
  disabled?: boolean;
}

/** Campo de modelo: un Dropdown estándar con buscador integrado. */
export function ModelPicker({ provider, models, value, onChange, labelledBy, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const listId = useId();

  const selected = models.find(model => model.id === value) ?? null;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? models.filter(model => model.id.toLowerCase().includes(needle) || model.label.toLowerCase().includes(needle)) : models;
  }, [models, query]);

  const legend = BADGES.filter(badge => filtered.some(model => badgesFor(provider, model).includes(badge)));

  function toggle(next: boolean) { setOpen(next); if (!next) setQuery(''); }
  function pick(model: ModelOption) { onChange(model); toggle(false); }

  return (
    <Dropdown open={open} onOpenChange={toggle}>
      <DropdownTrigger asChild>
        <button type="button" role="combobox" className="amd-input amd-select" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined} aria-labelledby={labelledBy} disabled={disabled}>
          {selected
            ? <><ProviderLogo provider={provider} size={18} /><span className="amd-select-t">{selected.label}</span></>
            : <span className="amd-select-t amd-select-ph">{t("Selecciona un modelo")}</span>}
          <svg className="amd-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </DropdownTrigger>
      <DropdownContent>
        <DropdownSearch value={query} onChange={setQuery} placeholder={t('Buscar modelo…')} />
        <DropdownList id={listId} label={t('Modelos disponibles')}>
          {filtered.slice(0, MAX_VISIBLE).map(model => (
            <DropdownItem key={model.id} title={model.label} subtitle={model.id} selected={value === model.id} icon={<ProviderLogo provider={provider} size={18} />} onSelect={() => pick(model)} meta={
              <span className="mc-badges">
                {badgesFor(provider, model).map(({ key, label, Icon }) => <span key={key} className={`mc-${key}`} title={t(label)} role="img" aria-label={t(label)}><Icon size={14} aria-hidden="true" /></span>)}
              </span>
            } />
          ))}
          {!filtered.length && <DropdownEmpty>{t("Ningún modelo coincide con tu búsqueda.")}</DropdownEmpty>}
          {filtered.length > MAX_VISIBLE && <DropdownEmpty>{t("Mostrando")} {MAX_VISIBLE} de {filtered.length}{t(". Sigue escribiendo para afinar.")}</DropdownEmpty>}
        </DropdownList>
        {legend.length > 0 && (
          <div className="mc-legend">
            {legend.map(({ key, label, Icon }) => <span key={key}><span className={`mc-${key}`}><Icon size={12} aria-hidden="true" /></span>{label}</span>)}
          </div>
        )}
      </DropdownContent>
    </Dropdown>
  );
}
