/**
 * Dropdown estándar de la app (menú flotante en portal). Todo dropdown nuevo se arma con estas piezas:
 *
 *   <Dropdown open={open} onOpenChange={setOpen}>
 *     <DropdownTrigger><button>…</button></DropdownTrigger>
 *     <DropdownContent>
 *       <DropdownSearch value={q} onChange={setQ} />
 *       <DropdownList label="Opciones">
 *         <DropdownItem selected title="Nombre" subtitle="detalle" icon={<Logo />} onSelect={…} />
 *       </DropdownList>
 *     </DropdownContent>
 *   </Dropdown>
 *
 * El aspecto (panel con borde degradado, sombra, filas de 36px, hover, check, animación de entrada) es el mismo
 * del menú de modelos del compositor: viven en las clases `.dd-*` de styles.css, agrupadas con `.mm` / `.mm-r`.
 */
import { t } from '@/lib/i18n';
import {
  forwardRef,
  useRef,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import * as Popover from '@radix-ui/react-popover';

export const Dropdown = Popover.Root;
export const DropdownTrigger = Popover.Trigger;

type ContentProps = Omit<ComponentPropsWithoutRef<typeof Popover.Content>, 'className'>;

/** Panel flotante: se abre bajo el disparador con su ancho y navega con flechas / Enter. */
export const DropdownContent = forwardRef<HTMLDivElement, ContentProps>(function DropdownContent(
  { children, onKeyDown, onOpenAutoFocus, ...rest },
  ref,
) {
  const panel = useRef<HTMLDivElement | null>(null);
  const setRef = (node: HTMLDivElement | null) => {
    panel.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>('.dd-item:not(:disabled)') ?? []);
    const search = panel.current?.querySelector<HTMLInputElement>('.dd-search input');
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      (items[index + 1] ?? items[0])?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (index <= 0) search?.focus();
      else items[index - 1]?.focus();
    } else if (event.key === 'Enter' && search && document.activeElement === search) {
      event.preventDefault();
      items[0]?.click();
    }
  }

  return (
    <Popover.Portal>
      <Popover.Content
        ref={setRef}
        className="dd-panel"
        side="bottom"
        align="start"
        sideOffset={6}
        collisionPadding={12}
        // Dentro de un diálogo modal la rueda y el tacto se bloquean fuera de su contenido: se dejan pasar.
        onWheel={(event) => event.stopPropagation()}
        onTouchMove={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
        onOpenAutoFocus={(event) => {
          onOpenAutoFocus?.(event);
          if (event.defaultPrevented) return;
          const search = panel.current?.querySelector<HTMLInputElement>('.dd-search input');
          if (search) {
            event.preventDefault();
            search.focus();
          }
        }}
        {...rest}
      >
        {children}
      </Popover.Content>
    </Popover.Portal>
  );
});

interface SearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputRef?: Ref<HTMLInputElement>;
}

/** Buscador integrado en la parte superior del panel. */
export function DropdownSearch({ value, onChange, placeholder = t('Buscar…'), inputRef }: SearchProps) {
  return (
    <div className="dd-search">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder.replace(/…$/, '')}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />
    </div>
  );
}

/** Lista desplazable de opciones (`role="listbox"`). */
export function DropdownList({ label, id, children }: { label: string; id?: string; children: ReactNode }) {
  return (
    <div className="dd-list" id={id} role="listbox" tabIndex={-1} aria-label={label}>
      {children}
    </div>
  );
}

interface ItemProps {
  title: string;
  subtitle?: string | undefined;
  icon?: ReactNode;
  /** Contenido a la derecha, antes del check. */
  meta?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

/** Fila de opción: icono, título, detalle opcional y check cuando está seleccionada. */
export function DropdownItem({ title, subtitle, icon, meta, selected = false, disabled, onSelect }: ItemProps) {
  return (
    <button type="button" role="option" aria-selected={selected} disabled={disabled} className={`dd-item opt${selected ? ' sel' : ''}`} onClick={onSelect}>
      {icon}
      <span className="dd-label">
        <span className="dd-name">{title}</span>
        {subtitle && subtitle !== title && <small>{subtitle}</small>}
      </span>
      {meta}
      <svg className="ck" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </button>
  );
}

/** Mensaje cuando no hay resultados. */
export function DropdownEmpty({ children }: { children: ReactNode }) {
  return <p className="dd-empty">{children}</p>;
}
