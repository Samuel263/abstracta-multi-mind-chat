import { t } from '@/lib/i18n';
/**
 * Tooltip delegado para elementos con `data-tip="texto"` que no son de React
 * (p. ej. botones que chat-interactions.js crea o cambia en tiempo de ejecución).
 * Usa los mismos estilos y animaciones que AppTooltip (.app-tip).
 */
/** Mismo criterio que AppTooltip: en móvil / pantallas táctiles no hay tooltips. */
const MOBILE_QUERY = "(max-width: 820px), (hover: none)";
const isMobile = () => !!window.matchMedia && window.matchMedia(MOBILE_QUERY).matches;

export function initDomTooltips(): () => void {
  if (typeof document === "undefined") return () => {};
  let tip: HTMLDivElement | null = null;
  let target: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closing: ReturnType<typeof setTimeout> | undefined;

  const find = (node: EventTarget | null) =>
    node instanceof Element ? (node.closest("[data-tip]") as HTMLElement | null) : null;

  function hide(immediate = false) {
    clearTimeout(timer);
    target = null;
    if (!tip) return;
    const el = tip;
    tip = null;
    clearTimeout(closing);
    if (immediate) {
      el.remove();
      return;
    }
    el.dataset["state"] = "closed";
    closing = setTimeout(() => el.remove(), 120);
  }

  function show(el: HTMLElement) {
    const text = el.dataset["tip"];
    if (!text || isMobile() || (el as HTMLButtonElement).disabled) return;
    hide(true);
    const node = document.createElement("div");
    node.className = "app-tip";
    node.setAttribute("role", "tooltip");
    node.dataset["state"] = "instant-open";
    node.textContent = t(text);
    node.style.cssText = "position:fixed;left:0;top:0;visibility:hidden";
    document.body.appendChild(node);
    const r = el.getBoundingClientRect();
    const w = node.offsetWidth;
    const h = node.offsetHeight;
    const pad = 12;
    let top = r.top - h - 8;
    let origin = "bottom";
    if (top < pad) {
      top = r.bottom + 8;
      origin = "top";
    }
    const left = Math.min(Math.max(pad, r.left + r.width / 2 - w / 2), window.innerWidth - w - pad);
    node.style.cssText = `position:fixed;left:${left}px;top:${top}px;transform-origin:${origin} center`;
    tip = node;
    target = el;
  }

  const onOver = (e: Event) => {
    if (isMobile()) return;
    const el = find(e.target);
    if (el === target) return;
    hide();
    if (!el) return;
    clearTimeout(timer);
    timer = setTimeout(() => show(el), 350);
    target = el;
  };
  const onOut = (e: Event) => {
    const el = find(e.target);
    if (el && el === target && !el.contains((e as MouseEvent).relatedTarget as Node | null)) hide();
  };
  const onFocus = (e: Event) => {
    const el = find(e.target);
    if (el && (e.target as HTMLElement).matches(":focus-visible")) show(el);
  };
  const onAway = () => hide(true);

  document.addEventListener("mouseover", onOver);
  document.addEventListener("mouseout", onOut);
  document.addEventListener("focusin", onFocus);
  document.addEventListener("focusout", onAway);
  document.addEventListener("pointerdown", onAway, true);
  document.addEventListener("keydown", onAway, true);
  window.addEventListener("scroll", onAway, true);
  return () => {
    document.removeEventListener("mouseover", onOver);
    document.removeEventListener("mouseout", onOut);
    document.removeEventListener("focusin", onFocus);
    document.removeEventListener("focusout", onAway);
    document.removeEventListener("pointerdown", onAway, true);
    document.removeEventListener("keydown", onAway, true);
    window.removeEventListener("scroll", onAway, true);
    hide(true);
  };
}
