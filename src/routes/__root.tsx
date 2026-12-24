import { Fragment, useSyncExternalStore } from "react";
import { settingsStore } from "../lib/settings-store";
import { applyLang, setLang, t, useLang } from "../lib/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";

import { registerServiceWorker } from "../lib/register-sw";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t('Página no encontrada')}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t('La página que buscas no existe o se movió.')}
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t('Ir al inicio')}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t('Esta página no cargó')}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t('Algo salió mal de nuestro lado. Actualiza o vuelve al inicio.')}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t('Volver a intentar')}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t('Ir al inicio')}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Abstract" },
      { name: "description", content: "Interfaz de conversación de novalabs’ Abstract." },
      { name: "author", content: "Lovable" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Abstract" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { property: "og:title", content: "Abstract" },
      { property: "og:description", content: "Interfaz de conversación de novalabs’ Abstract." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg?v=4", type: "image/svg+xml" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

// Aplica el tema guardado (o el del sistema) antes del primer pintado, para que ninguna pantalla parpadee en oscuro.
const THEME_SCRIPT = `(function(){try{var s=localStorage.getItem('theme');var t=s==='light'||s==='dark'?s:(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.setAttribute('data-theme',t)}catch(e){}try{var c=JSON.parse(localStorage.getItem('abstract.settings.v1')||'{}');if(typeof c.font==='string')document.documentElement.setAttribute('data-font',c.font);if(typeof c.fontSize==='number'&&c.fontSize>=12&&c.fontSize<=18)document.documentElement.style.setProperty('--chat-fs',(c.fontSize===14?15:c.fontSize)+'px')}catch(e){}})();`;

// La barra del sistema de la app instalada sigue el tema elegido dentro de la app.
const THEME_COLOR_SCRIPT = `(function(){var d=document.documentElement,m=document.createElement('meta');m.name='theme-color';function u(){m.content=d.getAttribute('data-theme')==='light'?'#fafafa':'#111114'}u();document.head.appendChild(m);new MutationObserver(u).observe(d,{attributes:true,attributeFilter:['data-theme']})})();`;

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_COLOR_SCRIPT }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const lang = useLang();
  applyLang(lang);
  // El idioma guardado en la cuenta manda sobre el del dispositivo.
  const saved = useSyncExternalStore(settingsStore.subscribe, () => settingsStore.get().language, () => 'auto' as const);
  useEffect(() => { if (saved !== 'auto') setLang(saved); }, [saved]);
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(event => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  useEffect(() => registerServiceWorker(), []);

  // Precarga la animación de la galaxia en segundo plano para que al abrir el diálogo salga al instante.
  useEffect(() => {
    const run = () => void import("../components/galaxy-hero").then(m => m.preloadGalaxy()).catch(() => undefined);
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else window.setTimeout(run, 300);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Fragment key={lang}><Outlet /></Fragment>
    </QueryClientProvider>
  );
}
