import { LanguageDialog } from './language-dialog';
import { t } from '@/lib/i18n';
import { useMemo, useEffect, useRef, useState, type CSSProperties, type ReactNode, useSyncExternalStore } from "react";
import { initializeInterface } from "./chat-interactions";
import { SlidingTitle, measureTitle } from "./sliding-title";
import { HugeiconsIcon } from "@hugeicons/react";
import { pickSuggestions } from "@/lib/home-suggestions";
import { pickPluginSuggestions, type PluginId } from "@/lib/plugin-suggestions";
import { DotLoader } from "./dot-loader";
import { MessageMarkdown } from "./message-markdown";
import { ComposerMenu } from "./composer-menu";
import { Thoughts } from "./thoughts";
import { ThinkingLabel } from "./thinking-label";
import { loadThoughtSeconds, loadThoughts } from "@/lib/thoughts";
import { AddModelDialog, type DetectResult } from "./add-model-dialog";
import { EditModelDialog } from "./edit-model-dialog";
import { SettingsDialog, useSettings } from "./settings-dialog";
import { ComposerFrost, Snowfall } from "./seasonal-touches";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { settingsStore } from "@/lib/settings-store";
import { notificationState, requestNotificationPermission } from "@/lib/notifications";
import { AppTooltip } from "./app-tooltip";
import { SearchStatus } from "./search-status";
import { ChatDots } from "./chat-dots";
import { UserMessage } from "./user-message";
import { createPermissionQueue, PermissionDock, PluginMessage } from "./plugin-permission";
import { awaitsDecision, trimAfterActions, type ActionOutcome } from "@/lib/plugin-actions";
import { useAttachments } from "./use-attachments";
import { useVision } from "./use-vision";
import { AppToaster } from "./app-toaster";
import { alerts } from "@/lib/toast";
import { ACCEPTED_TYPES, composeContent, parseContent, plainText } from "@/lib/attachments";
import { useChatFit } from "@/hooks/use-chat-fit";
import { initDomTooltips } from "@/lib/dom-tooltip";

import type { ChatSummary, ChatMessage } from '@/lib/chat-rules';
import type { ChatSuggestion } from '@/lib/chat-suggestions';
interface ChatProps {
  email?: string; avatarUrl?: string | null; onAvatarChange?: (file: File) => void; onAvatarRemove?: () => void; photoBusy?: boolean; photoError?: string;
  /** Respuesta en curso: `chatId` es null mientras un chat nuevo aún no existe. */
  generating?: { chatId: string | null; text: string } | null; onStop?: () => void;
  /** El usuario respondió los permisos de un mensaje; `continuation` es lo que la IA va añadiendo. */
  onResolve?: (messageId: string, outcomes: ActionOutcome[]) => void; continuation?: { messageId: string; text: string } | null;
  displayName?: string; workspaceName?: string; chats?: ChatSummary[]; messages?: ChatMessage[];
  activeId?: string | null; activeTitle?: string; pendingText?: string; streamingText?: string; onSelect?: (id: string) => void; onNew?: () => void;
  onSend?: (text: string) => Promise<void>; onSignOut?: () => void; pending?: boolean; error?: string;
  /** Página que ocupa el lugar del chat (Plugins). */
  page?: ReactNode; onPlugins?: () => void;
  hasMoreChats?: boolean; hasMoreMessages?: boolean; onMoreChats?: () => void; onMoreMessages?: () => void;
  onDetectModels?: (apiKey: string) => Promise<DetectResult>;
  onListModelOptions?: (id: string) => Promise<DetectResult>;
  notice?: string;
  /** Pensamientos de la respuesta en curso. */
  thinking?: string;
  thinkingSeconds?: number;
  /** Consulta web en curso (`''` si no se conoce); `null` cuando no está buscando. */
  searching?: string | null;
  /** Sugerencias reales del chat abierto: el título se ve en el chip y el prompt se envía al hacer clic. */
  suggestions?: ChatSuggestion[];
  /** Plugins activos, para las sugerencias de inicio; `null` mientras se consultan. */
  activePlugins?: PluginId[] | null;
  /** Chat temporal: no se guarda nada en la cuenta. */
  incognito?: boolean;
}
export function ChatInterface(props: ChatProps = {}) {
  const [homeResetKey, setHomeResetKey] = useState(0);
  useEffect(() => initializeInterface(), []);
  useEffect(() => initDomTooltips(), []);
  useEffect(() => {
    const home = !props.activeId && !props.pendingText && !props.streamingText && !(props.incognito && props.messages?.length);
    const app = document.querySelector<HTMLElement>('.app');
    if (app) app.dataset['chat'] = props.activeId ? 'saved' : '';
    // Abrir un chat guardado siempre saca del modo incógnito.
    if (props.activeId) window.dispatchEvent(new Event('abstract:incognito-exit'));
    app?.classList.toggle('view-home', home);
    const crumb = document.querySelector('.crumb span:last-child');
    if (crumb) crumb.textContent = props.page ? t('Plugins') : home ? t('Nueva conversación') : props.incognito ? t('Chat temporal') : props.chats?.find(chat => chat.id === props.activeId)?.title ?? props.activeTitle ?? t('Conversación');
  }, [props.activeId, props.activeTitle, props.chats, props.pendingText, props.streamingText, props.incognito, props.messages?.length, !!props.page]);
  const handleNew = () => {
    setHomeResetKey(current => current + 1);
    props.onNew?.();
  };
  return (<div className="app view-home is-loading is-loading-main" aria-busy="true">

  
  <Titlebar workspaceName={workspaceLabel(props.workspaceName)} />

  
  <Sidebar {...props} onNew={handleNew} />
  <div className="scrim" id="scrim"></div>

  
  <MainPanel {...props} homeResetKey={homeResetKey} />
  {props.page}
  <AddModelDialog detect={props.onDetectModels} />
  <EditModelDialog detect={props.onDetectModels} listOptions={props.onListModelOptions} />
  <AppToaster />
  <SettingsDialog email={props.email ?? ''} displayName={props.displayName ?? 'Usuario'} avatarUrl={props.avatarUrl ?? null} photoBusy={props.photoBusy ?? false} photoError={props.photoError ?? ''} {...(props.onAvatarChange ? { onAvatarChange: props.onAvatarChange } : {})} {...(props.onAvatarRemove ? { onAvatarRemove: props.onAvatarRemove } : {})} />
</div>);
}

/** El nombre que se crea por defecto está en la base en inglés; el que elija el usuario se respeta. */
function workspaceLabel(name?: string) { return !name || name === 'Mi workspace' ? t('Mi espacio de trabajo') : name; }

function Titlebar({ workspaceName }: { workspaceName: string }) { return (<header className="titlebar">
    <div className="logo-hit" aria-hidden="true"></div>
    <svg className="logo" viewBox="-60 -60 1728 1498"><path fill="currentColor" fillRule="evenodd" d="M650 0C880 0 1055 150 1144 400L1245 25L1529 25L1350 708C1325 800 1292 868 1292 895C1320 1015 1375 1109 1462 1109C1515 1109 1558 1058 1589 1004C1602 1040 1607 1085 1607 1135C1607 1268 1528 1367 1425 1367C1310 1367 1225 1235 1173 1051C1060 1245 870 1377 610 1377C250 1377 0 1085 0 700C0 300 280 0 650 0ZM655 108C890 108 1085 420 1085 640C1052 890 885 1262 635 1262C440 1262 324 1030 324 720C324 370 460 108 655 108Z"></path></svg>
    <svg className="logo-chev" width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>

    <div className="tb tb-toggle" id="sbToggle" role="button" tabIndex={0} aria-expanded="true" aria-label={t("Contraer barra lateral")} data-tip={t("Contraer barra lateral (Ctrl+B)")} style={{"left": "56px"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-ic)"} as CSSProperties}><path d="M2 12C2 8.31087 2 6.4663 2.81382 5.15877C3.1149 4.67502 3.48891 4.25427 3.91891 3.91554C5.08116 3 6.72077 3 10 3H14C17.2792 3 18.9188 3 20.0811 3.91554C20.5111 4.25427 20.8851 4.67502 21.1862 5.15877C22 6.4663 22 8.31087 22 12C22 15.6891 22 17.5337 21.1862 18.8412C20.8851 19.325 20.5111 19.7457 20.0811 20.0845C18.9188 21 17.2792 21 14 21H10C6.72077 21 5.08116 21 3.91891 20.0845C3.48891 19.7457 3.1149 19.325 2.81382 18.8412C2 17.5337 2 15.6891 2 12Z" stroke="currentColor" strokeWidth="1.6"></path><path d="M9.5 3L9.5 21" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6"></path><path d="M5 7H6M5 10H6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path></svg></div>
    <div className="tb tb-nav" style={{"left": "88px"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-back)"} as CSSProperties}><path d="M5.5 12.002H19" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path><path d="M10.9999 18.002C10.9999 18.002 4.99998 13.583 4.99997 12.0019C4.99996 10.4208 11 6.00195 11 6.00195" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path></svg></div>
    <div className="tb dim tb-nav" style={{"left": "119px"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-dim)"} as CSSProperties}><path d="M18.5 12L4.99997 12" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path><path d="M13 18C13 18 19 13.5811 19 12C19 10.4188 13 6 13 6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path></svg></div>
    <div className="tb tb-search" style={{"left": "152px"} as CSSProperties}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-search)"} as CSSProperties}><path d="M17 17L21 21" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path><path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path></svg></div>

    <div className="crumb" data-sk=""><span>{workspaceName}</span><span className="s">{"/"}</span><span>{"Error De Conexión En OpenRouter"}</span></div>

    <div className="tb tb-incog" id="incogBtn" role="button" tabIndex={0} aria-pressed="false" aria-label={t("Abrir modo incógnito")} data-tip={t("Abrir modo incógnito")}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11h18"></path><path d="m5 11 1.6-5.2a2 2 0 0 1 1.9-1.4h7a2 2 0 0 1 1.9 1.4L19 11"></path><circle cx="7.5" cy="17" r="2.5"></circle><circle cx="16.5" cy="17" r="2.5"></circle><path d="M10 16.5c1.3-.7 2.7-.7 4 0"></path></svg></div>
    <div className="tb" style={{"right": "46px", "color": "var(--tb-more)"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M11.9967 12.5V12M11.9967 6.5V6M11.9967 18.5V18M12.9967 12.5C12.9967 11.9477 12.549 11.5 11.9967 11.5C11.4444 11.5 10.9967 11.9477 10.9967 12.5C10.9967 13.0523 11.4444 13.5 11.9967 13.5C12.549 13.5 12.9967 13.0523 12.9967 12.5ZM12.9967 6.5C12.9967 5.94772 12.549 5.5 11.9967 5.5C11.4444 5.5 10.9967 5.94772 10.9967 6.5C10.9967 7.05228 11.4444 7.5 11.9967 7.5C12.549 7.5 12.9967 7.05228 12.9967 6.5ZM12.9967 18.5C12.9967 17.9477 12.549 17.5 11.9967 17.5C11.4444 17.5 10.9967 17.9477 10.9967 18.5C10.9967 19.0523 11.4444 19.5 11.9967 19.5C12.549 19.5 12.9967 19.0523 12.9967 18.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg></div>
    <div className="tb" style={{"right": "10px"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-ic)"} as CSSProperties}><path d="M2 12C2 8.3109 2 6.46633 2.81382 5.1588C3.1149 4.67505 3.48891 4.2543 3.91891 3.91557C5.08116 3.00003 6.72077 3.00003 10 3.00003H14C17.2792 3.00003 18.9188 3.00003 20.0811 3.91557C20.5111 4.2543 20.8851 4.67505 21.1862 5.1588C22 6.46633 22 8.3109 22 12C22 15.6892 22 17.5337 21.1862 18.8413C20.8851 19.325 20.5111 19.7458 20.0811 20.0845C18.9188 21 17.2792 21 14 21H10C6.72077 21 5.08116 21 3.91891 20.0845C3.48891 19.7458 3.1149 19.325 2.81382 18.8413C2 17.5337 2 15.6892 2 12Z" stroke="currentColor" strokeWidth="1.6"></path><path d="M14.5 3.00003L14.5 21" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6"></path><path d="M18 7.00006H19M18 10.0001H19" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path></svg></div>
  </header>); }

/** En móvil el sidebar es un panel superpuesto: al elegir algo se cierra (misma clase que usa chat-interactions.js). */
function closeSidebarOnMobile() {
  if (typeof window === 'undefined' || !window.matchMedia('(max-width:820px)').matches) return;
  document.querySelector('.app')?.classList.add('sb-closed');
  document.getElementById('sidebar')?.setAttribute('aria-hidden', 'true');
  document.getElementById('sbToggle')?.setAttribute('aria-expanded', 'false');
}

function Sidebar(props: ChatProps) {
  const [languageOpen, setLanguageOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const chats = props.chats ?? [];
  const creating = !!props.generating && props.generating.chatId === null;
  const { list, fit } = useChatFit(chats.length + (creating ? 1 : 0), !!props.hasMoreChats);
  // El chat abierto nunca queda escondido tras "Ver más": ocupa una de las filas que caben.
  const room = Math.max(0, fit - (creating ? 1 : 0));
  const activeHidden = chats.findIndex(chat => chat.id === props.activeId) >= room;
  const visibleChats = showAll ? chats : chats.filter((chat, index) => index < room - (activeHidden ? 1 : 0) || chat.id === props.activeId);
  const hiddenChats = chats.length > visibleChats.length;
  // Con la lista abierta, los chats antiguos se cargan solos al llegar al final.
  const loadOlder = () => {
    const box = list.current;
    if (showAll && props.hasMoreChats && box && box.scrollHeight - box.scrollTop - box.clientHeight < 80) props.onMoreChats?.();
  };
  useEffect(loadOlder, [showAll, chats.length, props.hasMoreChats]);
  return (<aside className="sidebar" id="sidebar"><div className="sb-in">
    <div className="ws sk-row">
      <div className="wi">{(workspaceLabel(props.workspaceName)).charAt(0).toUpperCase()}</div>
      <span className="wn">{workspaceLabel(props.workspaceName)}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{"flex": "none", "color": "var(--ic-chev)"} as CSSProperties}><path d="M18 14C18 14 13.5811 19 12 19C10.4188 19 6 14 6 14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path><path d="M18 9.99996C18 9.99996 13.5811 5.00001 12 5C10.4188 4.99999 6 10 6 10" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path></svg>
    </div>
    <div className="new-conv sk-row" role="button" tabIndex={0} onClick={() => { props.onNew?.(); closeSidebarOnMobile(); }} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); props.onNew?.(); closeSidebarOnMobile(); } }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{"color": "var(--ic-new)", "margin": "0 1px 0 1px"} as CSSProperties}><path d="M12.001 4.00101V20.001" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path><path d="M20.001 12.001L4.00098 12.001" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path></svg>
      <span>{t("Nueva conversación")}</span>
    </div>
    <div className="nav-item first sk-row">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{"color": "var(--ic-nav-1)"} as CSSProperties}><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8"></circle><path d="M12 8V12L14 14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path></svg>
      <span>{t("Automatizaciones")}</span>
    </div>
    <div className={`nav-item sk-row${props.page ? ' on' : ''}`} role="button" tabIndex={0} aria-current={props.page ? 'page' : undefined} onClick={() => { props.onPlugins?.(); closeSidebarOnMobile(); }} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); props.onPlugins?.(); closeSidebarOnMobile(); } }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{"color": "var(--ic-nav-2)", "transform": "scaleY(-1)"} as CSSProperties}><path d="M3 6.5C3 5.56936 3 5.10404 3.12236 4.72746C3.36965 3.96636 3.96636 3.36965 4.72746 3.12236C5.10404 3 5.56936 3 6.5 3C7.43064 3 7.89596 3 8.27254 3.12236C9.03364 3.36965 9.63035 3.96636 9.87764 4.72746C10 5.10404 10 5.56936 10 6.5C10 7.43064 10 7.89596 9.87764 8.27254C9.63035 9.03364 9.03364 9.63035 8.27254 9.87764C7.89596 10 7.43064 10 6.5 10C5.56936 10 5.10404 10 4.72746 9.87764C3.96636 9.63035 3.36965 9.03364 3.12236 8.27254C3 7.89596 3 7.43064 3 6.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path><path d="M3 17.5C3 16.5694 3 16.104 3.12236 15.7275C3.36965 14.9664 3.96636 14.3697 4.72746 14.1224C5.10404 14 5.56936 14 6.5 14C7.43064 14 7.89596 14 8.27254 14.1224C9.03364 14.3697 9.63035 14.9664 9.87764 15.7275C10 16.104 10 16.5694 10 17.5C10 18.4306 10 18.896 9.87764 19.2725C9.63035 20.0336 9.03364 20.6303 8.27254 20.8776C7.89596 21 7.43064 21 6.5 21C5.56936 21 5.10404 21 4.72746 20.8776C3.96636 20.6303 3.36965 20.0336 3.12236 19.2725C3 18.896 3 18.4306 3 17.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path><path d="M14 17.5C14 16.5694 14 16.104 14.1224 15.7275C14.3697 14.9664 14.9664 14.3697 15.7275 14.1224C16.104 14 16.5694 14 17.5 14C18.4306 14 18.896 14 19.2725 14.1224C20.0336 14.3697 20.6303 14.9664 20.8776 15.7275C21 16.104 21 16.5694 21 17.5C21 18.4306 21 18.896 20.8776 19.2725C20.6303 20.0336 20.0336 20.6303 19.2725 20.8776C18.896 21 18.4306 21 17.5 21C16.5694 21 16.104 21 15.7275 20.8776C14.9664 20.6303 14.3697 20.0336 14.1224 19.2725C14 18.896 14 18.4306 14 17.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path><path d="M17.5 3V10M21 6.5H14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path></svg>
      <span>{t("Plugins")}</span>
    </div>

    <div ref={list} onScroll={loadOlder} className={`sb-scroll${showAll ? ' all' : ''}`}>
    <div className="section sk-row" style={{"--skw": "56px"} as CSSProperties}>
      <span>{t("Proyectos")}</span>
    </div>
    <p className="empty-list">{t("Sin proyectos todavía")}</p>

    <div data-chats-heading className="section sk-row" style={{"--skw": "40px"} as CSSProperties}>
      <span>{t("Chats")}</span>
    </div>
    {props.generating && props.generating.chatId === null && <button type="button" className="chat chats-item sk-row" onClick={() => { props.onNew?.(); closeSidebarOnMobile(); }}><span>{plainText(props.generating.text).slice(0, 60)}</span><DotLoader /></button>}
    {visibleChats.map(chat => <button key={chat.id} type="button" onPointerEnter={e => measureTitle(e.currentTarget)} onFocus={e => measureTitle(e.currentTarget)} className={`chat chats-item sk-row${props.activeId === chat.id ? ' active' : ''}`} onClick={() => { props.onSelect?.(chat.id); closeSidebarOnMobile(); }}><SlidingTitle text={chat.title} />{props.generating?.chatId === chat.id ? <DotLoader /> : chat.unread && <span className="unread-dot" role="img" aria-label={t('Sin leer')} />}</button>)}
    {!props.chats?.length && !props.generating && <p className="empty-list">{t("Sin chats todavía")}</p>}
    {(showAll ? chats.length > fit : hiddenChats || props.hasMoreChats) && <button type="button" className="sb-more" onClick={() => { if (showAll && list.current) list.current.scrollTop = 0; setShowAll(!showAll); }}>{showAll ? t('Ver menos') : t('Ver más')}</button>}
    </div>

    <div className="account sk-row">
      <Menu.Root modal={false}>
        <Menu.Trigger asChild>
          <button type="button" className="acc-btn" aria-label={t("Menú de la cuenta")}>
            <div className="avatar">{props.avatarUrl ? <img src={props.avatarUrl} alt="" referrerPolicy="no-referrer" /> : (props.displayName ?? "Usuario").charAt(0).toUpperCase()}</div>
            <div className="acc-txt"><span className="acc-name">{t(props.displayName ?? "Usuario")}</span><span className="acc-sub">{"· Personal"}</span></div>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" style={{"flex": "none", "color": "var(--ic-chev)"} as CSSProperties}><path d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
          </button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className="acc-menu" side="top" align="start" sideOffset={8} collisionPadding={12}>
            {props.email && <><Menu.Label className="acc-email">{props.email}</Menu.Label><Menu.Separator className="acc-sep" /></>}
            <Menu.Item className="acc-item" onSelect={() => settingsStore.openPanel()}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"></path></svg>
              <span>{t("Ajustes")}</span><kbd>Ctrl ,</kbd>
            </Menu.Item>
            <Menu.Item className="acc-item" onSelect={() => setLanguageOpen(true)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>
              <span>{t('Idioma')}</span>
            </Menu.Item>
            <Menu.Separator className="acc-sep" />
            <Menu.Item className="acc-item" onSelect={() => props.onSignOut?.()}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="m16 17 5-5-5-5"></path><path d="M21 12H9"></path></svg>
              <span>{t("Cerrar sesión")}</span>
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
      <LanguageDialog open={languageOpen} onOpenChange={setLanguageOpen} />
    </div>
  </div></aside>); }

function StreamingMessage({ text }: { text: string }) {
  // El markdown se aplica sobre el texto parcial mientras llega; react-markdown tolera bloques sin cerrar.
  return <div className="msg streaming-msg" data-ai=""><div className="real streaming-text"><MessageMarkdown text={text} streaming /></div></div>;
}

const NO_SUGGESTIONS: ChatSuggestion[] = [];
function MainPanel(props: ChatProps & { homeResetKey: number }) {
  const { settings } = useSettings();
  const [permission, setPermission] = useState(notificationState);
  const notifying = settings.notifyOnComplete && permission === 'granted';
  // Se vuelve a leer el permiso si se activan desde Ajustes.
  useEffect(() => { setPermission(notificationState()); }, [settings.notifyOnComplete]);
  async function enableNotifications() {
    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'granted') settingsStore.update({ notifyOnComplete: true });
  }
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  const suggestions = props.suggestions ?? NO_SUGGESTIONS;
  // Tres sugerencias al azar al entrar, y otras nuevas cada vez que se vuelve al inicio.
  const atHome = !props.activeId && !props.pendingText && !props.streamingText && !(props.incognito && props.messages?.length);
  const wasHome = useRef(atHome);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (atHome && !wasHome.current) setRound(value => value + 1);
    wasHome.current = atHome;
  }, [atHome]);
  const plugins = props.activePlugins === undefined ? '' : props.activePlugins?.join() ?? null;
  // Se vuelven a sortear solo al regresar al inicio o si cambian los plugins activos.
  const starters = useMemo(() => plugins === null ? []
    : pickPluginSuggestions((plugins ? plugins.split(',') : []) as PluginId[]) ?? pickSuggestions(), [plugins, round]);
  // El difuminado del borde de los chips se calcula con su ancho: se recalcula cuando cambian las sugerencias.
  useEffect(() => { const id = requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))); return () => cancelAnimationFrame(id); }, [suggestions]);
  const vision = useVision();
  const noVision = vision.supported ? '' : t(`«${vision.name}» no admite imágenes. Elige otro modelo para adjuntarlas.`);
  const attachments = useAttachments(noVision);
  useEffect(() => { if (props.error) alerts.error(props.error); }, [props.error]);
  const picker = useRef<HTMLInputElement>(null);
  // Permisos de plugins: se muestran sobre el composer y ocultan sugerencias y aviso mientras tanto.
  const [queue] = useState(createPermissionQueue);
  const asking = !!useSyncExternalStore(queue.subscribe, queue.head, queue.head);
  async function send(override?: string) {
    // Las sugerencias se envían solas: los adjuntos pendientes solo acompañan a lo que escribe el usuario.
    const attached = override === undefined ? attachments.images : [];
    const text = composeContent((override ?? draft).trim(), attached);
    // La IA está esperando que respondas el permiso: no se manda nada nuevo hasta entonces.
    if (!text || props.pending || asking || sending.current || !props.onSend) return;
    if (attached.length && noVision) { alerts.warning(noVision); return; }
    // El mensaje sale del cuadro al instante; si falla, se devuelve para poder reintentar sin reescribir.
    // Una sugerencia se envía tal cual y no toca lo que el usuario esté escribiendo.
    const fromDraft = override === undefined;
    sending.current = true; if (fromDraft) { setDraft(''); attachments.set([]); }
    try { await props.onSend(text); }
    catch { if (fromDraft) { const failed = parseContent(text); setDraft(current => current || failed.text); attachments.set(failed.images); } /* The owner renders the mutation error. */ }
    finally { sending.current = false; }
  }
  // Sigue lo último de la conversación solo si ya estabas al final: subir a leer no te arrastra abajo.
  const follow = useRef(true);
  const [awayFromEnd, setAwayFromEnd] = useState(false);
  function trackScroll() {
    const box = scrollRef.current;
    if (!box) return;
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    follow.current = atEnd;
    setAwayFromEnd(!atEnd);
  }
  // Al cambiar de chat o enviar un mensaje se vuelve a seguir el final.
  useEffect(() => { follow.current = true; }, [props.activeId]);
  useEffect(() => { if (props.pendingText) follow.current = true; }, [props.pendingText]);
  useEffect(() => {
    const box = scrollRef.current;
    if (box && follow.current) box.scrollTop = box.scrollHeight;
    trackScroll();
  }, [props.messages?.length, props.pendingText, props.streamingText, props.thinking, props.searching, props.pending, props.activeId, props.notice, props.continuation?.text]);
  function scrollToEnd() {
    const box = scrollRef.current;
    if (!box) return;
    follow.current = true;
    // Mientras llega una respuesta se salta directo: una animación se quedaría corta.
    box.scrollTo({ top: box.scrollHeight, behavior: props.pending ? 'auto' : 'smooth' });
  }
  const onResolve = useRef(props.onResolve);
  onResolve.current = props.onResolve;
  useEffect(() => { queue.onDone = (messageId, outcomes) => onResolve.current?.(messageId, outcomes); }, [queue]);
  const [dockElement, setDockElement] = useState<HTMLDivElement | null>(null);
  const dock = useMemo(() => ({ queue, element: dockElement }), [queue, dockElement]);
  useEffect(() => {
    if (!dockElement || typeof ResizeObserver === 'undefined') return;
    // La conversación deja libre el alto de la tarjeta.
    const observer = new ResizeObserver(() => {
      dockElement.closest<HTMLElement>('.main')?.style.setProperty('--perm-h', `${dockElement.offsetHeight}px`);
      const box = scrollRef.current;
      if (box && follow.current) box.scrollTop = box.scrollHeight;
    });
    observer.observe(dockElement);
    return () => observer.disconnect();
  }, [dockElement]);
  // Un punto por respuesta, incluida la que está llegando.
  const replies = (props.messages ?? []).filter(message => message.role !== 'user').map(message => ({ id: message.id, text: message.content }));
  if (props.streamingText) replies.push({ id: 'streaming', text: props.streamingText });
  return (<main className="main" {...attachments.dropHandlers}>
    {attachments.dragging && <div className="drop-zone">{noVision || t('Suelta las imágenes aquí')}</div>}
    <div className="home">
      <div className="logo-wrap">
        <canvas id="homeLogoGL" width="360" height="312" aria-hidden="true"></canvas>
        <svg className="home-logo" id="homeLogo" viewBox="-60 -60 1728 1498"><defs><linearGradient id="hlg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{"stopColor": "var(--hl-a)"} as CSSProperties}></stop><stop offset="1" style={{"stopColor": "var(--hl-b)"} as CSSProperties}></stop></linearGradient></defs></svg>
      </div>
      <h1 className="home-title" id="homeTitle"></h1>
    </div>
    <PermissionDock.Provider value={dock}><div className="scroll" id="scroll" ref={scrollRef} onScroll={trackScroll}><div className="col">
      {(props.messages ?? []).map((message, index, all) => <div key={message.id} className={message.role === 'user' ? 'bubble' : 'msg'} {...(message.role === 'user' ? {} : { 'data-ai': '' })}><div className="real">{message.role === 'user' ? <UserMessage content={message.content} /> : <><Thoughts text={message.thinking || (props.activeId ? loadThoughts(props.activeId, message.content) : '')} seconds={(props.activeId ? loadThoughtSeconds(props.activeId, message.content) : 0) || message.thinkingSeconds} /><PluginMessage.Provider value={{ id: message.id, awaiting: index === all.length - 1 && !props.pending && !props.pendingText && !props.streamingText && !props.hasMoreMessages && awaitsDecision(message.content) }}><MessageMarkdown text={props.continuation?.messageId === message.id && props.continuation.text ? `${message.content.trimEnd()}\n\n${props.continuation.text}` : message.content} messageId={message.id} /></PluginMessage.Provider></>}</div></div>)}
      {props.pendingText && <div className="bubble"><div className="real"><UserMessage content={props.pendingText} /></div></div>}
      {props.notice && <div role="status" className="msg fallback-notice"><div className="real">{props.notice}</div></div>}
      {props.thinking && <div className="msg"><div className="real"><Thoughts text={props.thinking} live={!props.streamingText} seconds={props.thinkingSeconds} /></div></div>}
      {props.streamingText && <StreamingMessage text={trimAfterActions(props.streamingText)} />}
      {props.searching != null && <SearchStatus query={props.searching} />}
      {props.pending && props.searching == null && !props.streamingText && !props.thinking && !props.continuation?.text && <div role="status" className="msg"><div className="real thoughts"><ThinkingLabel /></div></div>}
      {asking && <div role="status" className="msg"><div className="real thoughts">{t("Esperando tu respuesta…")}</div></div>}
      {props.hasMoreMessages && <button className="auth-text-button" onClick={props.onMoreMessages}>{t("Más mensajes")}</button>}
    </div></div></PermissionDock.Provider>
    <ChatDots box={scrollRef} replies={replies} />
    <button className={`to-end${awayFromEnd ? ' show' : ''}${suggestions.length ? ' has-chips' : ''}`} aria-hidden={!awayFromEnd} tabIndex={awayFromEnd ? 0 : -1} type="button" aria-label={t("Ir al final del chat")} onClick={scrollToEnd}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14" /><path d="m6 13 6 6 6-6" /></svg></button>

    <div className={`cw${attachments.images.length ? ' has-attachments' : ''}`} data-notify={notifying ? 'on' : undefined} data-permission={asking ? 'on' : undefined}>
      <div className="perm-dock" ref={setDockElement} />
      {attachments.images.length > 0 && <div className="attach-list">{attachments.images.map((source, index) => <div key={index} className="attach-item"><img src={source} alt={t("Imagen adjunta")} /><button type="button" aria-label={t("Quitar imagen")} onClick={() => attachments.remove(index)}>×</button></div>)}</div>}
      <div className="chips" id="chips">{suggestions.map(item => <AppTooltip key={item.title} content={item.prompt}><button className="chip" type="button" disabled={props.pending} onClick={() => void send(item.prompt)}>{item.title}</button></AppTooltip>)}</div>
      <div className="sugs" id="sugs">
        {starters.map(item => <AppTooltip key={item.title} content={t(item.prompt)} side="right" delay={500}><button className="sug" type="button" disabled={props.pending} onClick={() => void send(t(item.prompt))}>{'logo' in item ? <img src={item.logo} width="16" height="16" alt="" /> : <HugeiconsIcon icon={item.icon} size={16} strokeWidth={1.8} color={item.color} aria-hidden="true" />}<span>{t(item.title)}</span></button></AppTooltip>)}
      </div>
      <div className="wspick" id="wspick">
        <div className="wi" aria-hidden="true">{(workspaceLabel(props.workspaceName)).charAt(0).toUpperCase()}</div>
        <span id="wspickName">{workspaceLabel(props.workspaceName)}</span>
      </div>
      {props.onStop
        ? <AppTooltip content={t("Detener generación")} delay={500}><button className="a stop-gen" type="button" aria-label={t("Detener generación")} onClick={props.onStop}><i /></button></AppTooltip>
        : <AppTooltip content={t("Enviar mensaje")} delay={500}><button className={`a send demo-send${(draft.trim() || attachments.images.length) && !props.pending && !asking ? ' ready' : ''}`} type="button" aria-label={t("Enviar mensaje")} disabled={(!draft.trim() && !attachments.images.length) || props.pending || asking} onClick={() => void send()}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path></svg></button></AppTooltip>}
      <div className="notice" id="notice" style={notifying ? { display: 'none' } : undefined}>
        <svg className="nic nic-b" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10.268 21a2 2 0 0 0 3.464 0"></path><path d="M15 8h6"></path><path d="M18 5v6"></path><path d="M20.002 14.464a9 9 0 0 0 .738.863A1 1 0 0 1 20 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 8.75-5.332"></path></svg>
        <span className="nt"><span className="nt-l">{t("Recibe una notificación cuando Abstract termine")}</span><span className="nt-s">{t("Avisarme al terminar")}</span></span>
        <svg className="nic nic-i" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>
        <span className="nspace"></span>
        <button className="act" type="button" disabled={permission === 'denied' || permission === 'unsupported'} title={permission === 'denied' ? t('Permite las notificaciones en los ajustes del sitio del navegador') : permission === 'unsupported' ? t('En iPhone o iPad, agrega Abstract a la pantalla de inicio') : undefined} onClick={() => void enableNotifications()}>{permission === 'denied' ? t('Bloqueadas') : permission === 'unsupported' ? t('No disponible') : t('Activar')}</button>
        <AppTooltip content={t("Cerrar")}><button className="x" id="noticeX" type="button" aria-label={t("Cerrar")}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></AppTooltip>
      </div>
      <div className="ring">{settings.seasonalTouches && <Snowfall />}</div>
      <div className="composer">{settings.seasonalTouches && <ComposerFrost />}</div>
      <div className="sk-only sk-comp" aria-hidden="true">
        <i className="sk" style={{"left": "18px", "top": "29px", "width": "260px", "height": "11px"} as CSSProperties}></i>
        <i className="sk" style={{"left": "19px", "top": "63px", "width": "14px", "height": "14px", "borderRadius": "5px"} as CSSProperties}></i>
        <i className="sk" style={{"left": "47px", "top": "65px", "width": "112px", "height": "10px"} as CSSProperties}></i>
        <i className="sk" style={{"right": "95px", "top": "65px", "width": "44px", "height": "10px"} as CSSProperties}></i>
        <i className="sk" style={{"right": "58.5px", "top": "62.5px", "width": "15px", "height": "15px"} as CSSProperties}></i>
        <i className="sk" style={{"right": "12px", "top": "56px", "width": "28px", "height": "28px", "borderRadius": "50%"} as CSSProperties}></i>
      </div>

      <textarea className="a ph message-input" aria-label={t("Mensaje")} placeholder={t("Escribe un mensaje…")} value={draft} maxLength={4000} onPaste={event => { const files = Array.from(event.clipboardData.files); if (files.length) { event.preventDefault(); void attachments.add(files); } }} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key !== 'Enter' || e.nativeEvent.isComposing) return; const submit = settings.enterToSend ? !e.shiftKey : (e.ctrlKey || e.metaKey); if (submit) { e.preventDefault(); void send(); } }} />
      <ComposerMenu vision={vision.supported} onUpload={() => picker.current?.click()} onCapture={file => void attachments.add([file])}>
        <button type="button" aria-label={t("Abrir opciones")} className="a hit attach-btn" style={{ left: '12px', top: '56px', color: 'var(--comp-plus)' }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M12.001 4.00101V20.001" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path><path d="M20.001 12.001L4.00098 12.001" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path></svg></button>
      </ComposerMenu>
      <input ref={picker} type="file" accept={ACCEPTED_TYPES.join(',')} multiple hidden onChange={event => { void attachments.add(Array.from(event.target.files ?? [])); event.target.value = ''; }} />

      <div className="mmw" id="mmw">
        <div className="ms" id="ms">
          <div className="ms-l"><span>{t("Faster")}</span><span>{t("Smarter")}</span></div>
          <div className="ms-t" id="msT" role="slider" tabIndex={0} aria-label={t("Velocidad frente a inteligencia")} aria-valuemin={0} aria-valuemax={3} aria-valuenow={2}>
            <div className="ms-f"><canvas id="msGL"></canvas></div><i className="ms-d" style={{"--i": "0"} as CSSProperties}></i><i className="ms-d" style={{"--i": "1"} as CSSProperties}></i><i className="ms-d" style={{"--i": "2"} as CSSProperties}></i><i className="ms-d" style={{"--i": "3"} as CSSProperties}></i><div className="ms-k"></div>
          </div>
        </div>
        <div className="mm" id="mm" role="menu" aria-label={t("Modelo")}></div>
      </div>
      <div className="a model" role="button" tabIndex={0} aria-haspopup="menu" aria-expanded="false" aria-label={t("Seleccionar modelo")}>
        <svg className="model-plus" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13.3382 10H10.6618C9.1273 10 8.36006 10 8.08543 9.49297C7.8108 8.98594 8.21743 8.32019 9.0307 6.9887L10.3689 4.79773C11.101 3.59924 11.467 3 12 3C12.533 3 12.899 3.59924 13.6311 4.79773L14.9693 6.9887C15.7826 8.32019 16.1892 8.98594 15.9146 9.49297C15.6399 10 14.8727 10 13.3382 10Z"></path><circle cx="17.5" cy="17.5" r="3.5"></circle><path d="M9.66294 20.1111C10 19.6067 10 18.9045 10 17.5C10 16.0955 10 15.3933 9.66294 14.8889C9.51702 14.6705 9.32952 14.483 9.11114 14.3371C8.60669 14 7.90446 14 6.5 14C5.09554 14 4.39331 14 3.88886 14.3371C3.67048 14.483 3.48298 14.6705 3.33706 14.8889C3 15.3933 3 16.0955 3 17.5C3 18.9045 3 19.6067 3.33706 20.1111C3.48298 20.3295 3.67048 20.517 3.88886 20.6629C4.39331 21 5.09554 21 6.5 21C7.90446 21 8.60669 21 9.11114 20.6629C9.32952 20.517 9.51702 20.3295 9.66294 20.1111Z"></path></svg>
        <i className="model-provider-logo" aria-hidden="true" /><span>{t("Add provider")}</span><span className="lvl">{""}</span>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" style={{"marginLeft": "5px", "color": "var(--model-chev)"} as CSSProperties}><path d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
      </div>

      <div className="a auto">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M18.7088 3.49534C16.8165 2.55382 14.5009 2 12 2C9.4991 2 7.1835 2.55382 5.29116 3.49534C4.36318 3.95706 3.89919 4.18792 3.4496 4.91378C3 5.63965 3 6.34248 3 7.74814V11.2371C3 16.9205 7.54236 20.0804 10.173 21.4338C10.9067 21.8113 11.2735 22 12 22C12.7265 22 13.0933 21.8113 13.8269 21.4338C16.4576 20.0804 21 16.9205 21 11.2371L21 7.74814C21 6.34249 21 5.63966 20.5504 4.91378C20.1008 4.18791 19.6368 3.95706 18.7088 3.49534Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"></path></svg>
        <span>{t("Auto")}</span>
      </div>
      <div className="a hit mic" style={{"right": "84.5px", "top": "55.5px", "color": "var(--comp-mic)"} as CSSProperties}><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M7 6.5C7 4.01472 9.01472 2 11.5 2C13.9853 2 16 4.01472 16 6.5V11.5C16 13.9853 13.9853 16 11.5 16C9.01472 16 7 13.9853 7 11.5V6.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"></path><path d="M11.5 19H11.0828C7.57267 19 4.57706 16.4623 4 13M11.5 19H11.9172C15.4273 19 18.4229 16.4623 19 13M11.5 19V22" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"></path></svg></div>

      <div className="a voice">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M9 3V21" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M6 7V17" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M12 6V18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M15 9L15 15" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M18 7L18 17" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M21 11L21 13" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M3 11L3 13" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path></svg>
      </div>
      <div className="a stop"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{"color": "var(--stop-red)", "fill": "var(--stop-red)"} as CSSProperties}><path d="M4 12C4 8.72077 4 7.08116 4.81382 5.91891C5.1149 5.48891 5.48891 5.1149 5.91891 4.81382C7.08116 4 8.72077 4 12 4C15.2792 4 16.9188 4 18.0811 4.81382C18.5111 5.1149 18.8851 5.48891 19.1862 5.91891C20 7.08116 20 8.72077 20 12C20 15.2792 20 16.9188 19.1862 18.0811C18.8851 18.5111 18.5111 18.8851 18.0811 19.1862C16.9188 20 15.2792 20 12 20C8.72077 20 7.08116 20 5.91891 19.1862C5.48891 18.8851 5.1149 18.5111 4.81382 18.0811C4 16.9188 4 15.2792 4 12Z" stroke="currentColor" strokeWidth="1.5"></path></svg></div>
    </div>
  </main>); }
