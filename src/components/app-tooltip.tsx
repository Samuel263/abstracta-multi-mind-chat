import type { ReactElement, ReactNode } from "react";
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
}

/** Tooltip con el mismo estilo y animación que los menús (ver .app-tip en styles.css). */
export function AppTooltip({
  content,
  children,
  side = "top",
  align = "center",
  delay = 350,
  disabled,
}: AppTooltipProps) {
  if (disabled || content === "" || content == null) return children;
  return (
    <T.Provider delayDuration={delay} skipDelayDuration={150}>
      <T.Root>
        <T.Trigger asChild>{children}</T.Trigger>
        <T.Portal>
          <T.Content
            className="app-tip"
            side={side}
            align={align}
            sideOffset={8}
            collisionPadding={12}
          >
            {content}
          </T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  );
}
