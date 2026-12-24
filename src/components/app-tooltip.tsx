import { t } from '@/lib/i18n';
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import * as T from "@radix-ui/react-tooltip";

interface AppTooltipProps {
  /** Texto (o contenido) que se muestra en el tooltip. */
  content: ReactNode;
  /** Elemento que lo dispara; debe aceptar ref y props (botón, div…). */
  children: ReactElement;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  /** Milisegundos antes de mostrarse al pasar el mouse. */
  delay?: number;
  disabled?: boolean;
  /** Solo se muestra si el texto del disparador quedó cortado con «…» (p. ej. títulos de chats). */
  onlyWhenTruncated?: boolean;
}

const MOBILE_QUERY = "(max-width: 820px), (hover: none)";
function isMobile() {
  return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(MOBILE_QUERY).matches;
}

/** ¿Alguna parte del elemento (él o sus hijos) tiene más texto del que cabe? */
function isTruncated(root: HTMLElement | null): boolean {
  if (!root) return false;
  const nodes: HTMLElement[] = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))];
  return nodes.some((node) => node.scrollWidth > node.clientWidth + 1);
}

/** Tooltip con el mismo estilo y animación que los menús (ver .app-tip en styles.css). */
export function AppTooltip({
  content,
  children,
  side = "top",
  align = "center",
  delay = 350,
  disabled,
  onlyWhenTruncated = false,
}: AppTooltipProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(() => isMobile());
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const on = () => setMobile(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  if (mobile || disabled || content === "" || content == null) return children;
  return (
    <T.Provider delayDuration={delay} skipDelayDuration={150}>
      <T.Root
        open={open}
        onOpenChange={(next) => setOpen(next && (!onlyWhenTruncated || isTruncated(trigger.current)))}
      >
        <T.Trigger asChild ref={trigger}>
          {children}
        </T.Trigger>
        <T.Portal>
          <T.Content
            className="app-tip"
            side={side}
            align={align}
            sideOffset={8}
            collisionPadding={12}
          >
            {typeof content === 'string' ? t(content) : content}
          </T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  );
}
