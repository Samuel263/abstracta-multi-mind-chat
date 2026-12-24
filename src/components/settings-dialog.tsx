import { t } from '@/lib/i18n';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppTooltip } from './app-tooltip';
import * as Dialog from '@radix-ui/react-dialog';
import { SECTIONS, SETTING_DEFS, matchesQuery, type SectionId, type SettingDef, type Settings } from '@/lib/settings';
import { settingsStore, type SyncState } from '@/lib/settings-store';
import { modelStore } from '@/lib/model-store';
import { ProviderLogo } from './provider-logo';
import { providerLabel } from '@/lib/model-providers';
import { notificationState, requestNotificationPermission } from '@/lib/notifications';

const NOTE: Partial<Record<SyncState, string>> = {
  synced: 'Guardado en tu cuenta.',
  syncing: 'Guardando…',
  unavailable: 'La sincronización en la nube aún no está configurada. Tus ajustes se guardan en este dispositivo.',
  error: 'No se pudo sincronizar con la nube. Tus ajustes se guardan en este dispositivo.',
};

export function useSettings() {
  return useSyncExternalStore(settingsStore.subscribe, settingsStore.getSnapshot, settingsStore.getSnapshot);
}

const svg = { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const ICONS: Record<SectionId, ReactNode> = {
  account: <svg {...svg}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>,
  general: <svg {...svg}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>,
  appearance: <svg {...svg}><path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4.5 4H15a2 2 0 0 0-1.4 3.4c.5.6.4 1.2.1 1.7-.4.6-1 .9-1.7.9Z" /><circle cx="7.5" cy="11.5" r="1" /><circle cx="12" cy="7.5" r="1" /><circle cx="16.5" cy="11.5" r="1" /></svg>,
  models: <svg {...svg}><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8Z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z" /></svg>,
};
const THEME_ICONS = {
  system: <svg {...svg}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>,
  light: <svg {...svg}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>,
  dark: <svg {...svg}><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" /></svg>,
};
const THEME_LABELS = { system: 'Sistema', light: 'Claro', dark: 'Oscuro' } as const;

function Control({ def, settings }: { def: SettingDef; settings: Settings }) {
  const id = `sp-${def.key}`;
  const value = settings[def.key];
  if (def.control === 'switch') {
    return <button type="button" role="switch" id={id} aria-checked={value === true} aria-labelledby={`${id}-l`} className="sp-switch" onClick={() => settingsStore.update({ [def.key]: value !== true })}><i /></button>;
  }
  if (def.control === 'theme') {
    return (
      <div className="sp-seg" role="radiogroup" aria-labelledby={`${id}-l`}>
        {(['system', 'light', 'dark'] as const).map(option => (
          <AppTooltip key={option} content={t(THEME_LABELS[option])}><button type="button" role="radio" aria-checked={value === option} aria-label={t(THEME_LABELS[option])} className={value === option ? 'on' : ''} onClick={() => settingsStore.update({ theme: option })}>{THEME_ICONS[option]}</button></AppTooltip>
        ))}
      </div>
    );
  }
  return (
    <select id={id} className="sp-select" aria-labelledby={`${id}-l`} value={String(value)} onChange={event => settingsStore.update({ [def.key]: def.key === 'fontSize' ? Number(event.target.value) : event.target.value })}>
      {def.options?.map(option => <option key={option.value} value={option.value}>{t(option.label)}</option>)}
    </select>
  );
}

/** El permiso es de cada dispositivo, aunque el ajuste se sincronice con la cuenta. */
function NotificationControl({ settings }: { settings: Settings }) {
  const [permission, setPermission] = useState(notificationState);
  const on = settings.notifyOnComplete && permission === 'granted';
  async function toggle() {
    if (on) { settingsStore.update({ notifyOnComplete: false }); return; }
    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'granted') settingsStore.update({ notifyOnComplete: true });
  }
  return <button type="button" role="switch" id="sp-notifyOnComplete" aria-checked={on} aria-labelledby="sp-notifyOnComplete-l" className="sp-switch" disabled={permission === 'unsupported' || permission === 'denied'} onClick={() => void toggle()}><i /></button>;
}

function notificationHint(): string {
  const permission = notificationState();
  if (permission === 'denied') return ` ${t('Bloqueadas en este navegador: permítelas en los ajustes del sitio.')}`;
  if (permission === 'unsupported') return ` ${t('No disponibles aquí. En iPhone o iPad, agrega primero Abstract a la pantalla de inicio.')}`;
  return '';
}

function Row({ def, settings }: { def: SettingDef; settings: Settings }) {
  const id = `sp-${def.key}`;
  return (
    <div className={`sp-row${def.control === 'switch' || def.control === 'theme' ? '' : ' stack'}`}>
      <div className="sp-txt"><label id={`${id}-l`} htmlFor={id}>{t(def.label)}</label>{def.description && <small>{t(def.description)}{def.key === 'notifyOnComplete' && notificationHint()}</small>}</div>
      {def.key === 'notifyOnComplete' ? <NotificationControl settings={settings} /> : <Control def={def} settings={settings} />}
    </div>
  );
}

/** Un interruptor por modelo guardado: apagado, nunca entra como respaldo automático. */
function FallbackModels({ settings }: { settings: Settings }) {
  const { models } = useSyncExternalStore(modelStore.subscribe, modelStore.getSnapshot, modelStore.getSnapshot);
  if (!models.length) return null;
  const off = settings.fallbackDisabled;
  // Al guardar se descartan los ids de modelos que ya se borraron.
  const toggle = (id: string) => settingsStore.update({ fallbackDisabled: off.includes(id) ? off.filter(item => item !== id) : [...off.filter(item => models.some(model => model.id === item)), id] });
  return (
    <>
      <p className="sp-sub sp-list-t">{t("Usar como respaldo")}</p>
      <p className="sp-note sp-list-d">{settings.autoFailover ? t('Los modelos apagados nunca se eligen solos. Puedes seleccionarlos tú.') : t('Activa el cambio automático de modelo para usar respaldos.')}</p>
      <div className="sp-card">
        {models.map(model => (
          <div className="sp-row" key={model.id}>
            <ProviderLogo provider={model.provider} size={18} />
            <div className="sp-txt sp-grow"><label id={`sp-fb-${model.id}-l`} htmlFor={`sp-fb-${model.id}`}>{model.name}</label><small>{providerLabel(model.provider)}, {model.modelId}</small></div>
            <button type="button" role="switch" id={`sp-fb-${model.id}`} aria-checked={!off.includes(model.id)} aria-labelledby={`sp-fb-${model.id}-l`} className="sp-switch" disabled={!settings.autoFailover} onClick={() => toggle(model.id)}><i /></button>
          </div>
        ))}
      </div>
    </>
  );
}

export interface AccountSettingsProps {
  email?: string; displayName?: string; avatarUrl?: string | null; photoBusy?: boolean; photoError?: string;
  onAvatarChange?: (file: File) => void; onAvatarRemove?: () => void;
}

function ProfileCard({ email, displayName = 'Usuario', avatarUrl, photoBusy, photoError, onAvatarChange, onAvatarRemove }: AccountSettingsProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="sp-card">
      <div className="sp-row sp-profile">
        <div className="sp-photo">{avatarUrl ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" /> : displayName.charAt(0).toUpperCase()}</div>
        <div className="sp-txt"><strong>{t(displayName)}</strong>{email && <small>{email}</small>}</div>
        <div className="sp-actions">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden aria-label={t('Foto de perfil')} onChange={event => { const file = event.target.files?.[0]; if (file) onAvatarChange?.(file); event.target.value = ''; }} />
          <button type="button" className="sp-btn" disabled={photoBusy} onClick={() => input.current?.click()}>{photoBusy ? t('Guardando…') : t('Cambiar foto')}</button>
          {avatarUrl && <button type="button" className="sp-btn" disabled={photoBusy} onClick={() => onAvatarRemove?.()}>{t("Quitar")}</button>}
        </div>
      </div>
      {photoError && <p className="sp-error" role="alert">{t(photoError)}</p>}
    </div>
  );
}

export function SettingsDialog(account: AccountSettingsProps = {}) {
  const { open, section, settings, sync } = useSettings();
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  const current = SECTIONS.find(item => item.id === section) ?? SECTIONS[0]!;

  useEffect(() => { if (!open) setQuery(''); }, [open]);
  // Ctrl/⌘ + , abre los ajustes desde cualquier parte, como en otras apps.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key === ',') { event.preventDefault(); settingsStore.openPanel(); }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => SETTING_DEFS.filter(def => matchesQuery(def, query)), [query]);
  const groups = [...new Set(SECTIONS.map(item => item.group))];
  const note = current.id === 'account' && !searching ? undefined : NOTE[sync];
  const profileMatches = searching && 'profile photo avatar picture account foto perfil cuenta imagen'.includes(query.trim().toLowerCase());
  const total = results.length + (profileMatches ? 1 : 0);

  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!next) settingsStore.closePanel(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="amd-overlay" />
        <Dialog.Content className="sp" aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); document.querySelector<HTMLElement>('.acc-btn')?.focus(); }}>
          <nav className="sp-nav" aria-label={t('Secciones de ajustes')}>
            <input className="sp-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Buscar ajustes')} aria-label={t('Buscar ajustes')} autoComplete="off" />
            {groups.map(group => (
              <div className="sp-group" key={group}>
                <span className="sp-group-t">{t(group).toUpperCase()}</span>
                {SECTIONS.filter(item => item.group === group).map(item => (
                  <button key={item.id} type="button" className={`sp-item${!searching && section === item.id ? ' on' : ''}`} aria-current={!searching && section === item.id ? 'page' : undefined} onClick={() => { setQuery(''); settingsStore.setSection(item.id); }}>{ICONS[item.id]}<span>{t(item.label)}</span></button>
                ))}
              </div>
            ))}
          </nav>
          <div className="sp-body">
            <AppTooltip content={t('Cerrar ajustes')}><Dialog.Close className="sp-x" aria-label={t('Cerrar ajustes')}><svg {...svg} width={16} height={16}><path d="M18 6 6 18M6 6l12 12" /></svg></Dialog.Close></AppTooltip>
            {searching ? (
              <>
                <Dialog.Title className="sp-title">{t("Resultados de búsqueda")}</Dialog.Title>
                <p className="sp-sub">{total} {total === 1 ? t('ajuste') : t('ajustes')} {t('para')} {'“'}{query.trim()}{'”'}</p>
                {profileMatches && <ProfileCard {...account} />}
                {results.length > 0 && <div className="sp-card">{results.map(def => <Row key={def.key} def={def} settings={settings} />)}</div>}
                {results.some(def => def.key === 'autoFailover') && <FallbackModels settings={settings} />}
                {total === 0 && <p className="sp-empty">{t("Ningún ajuste coincide con tu búsqueda.")}</p>}
              </>
            ) : (
              <>
                <Dialog.Title className="sp-title">{t(current.label)}</Dialog.Title>
                <p className="sp-sub">{t(current.description)}</p>
                {current.id === 'account' ? <ProfileCard {...account} /> : <div className="sp-card">{SETTING_DEFS.filter(def => def.section === current.id).map(def => <Row key={def.key} def={def} settings={settings} />)}</div>}
                {current.id === 'models' && <FallbackModels settings={settings} />}
              </>
            )}
            {note && <p className="sp-note" role="status">{t(note)}</p>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
