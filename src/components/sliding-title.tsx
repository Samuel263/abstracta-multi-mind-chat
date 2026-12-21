const SPEED = 28; // px por segundo

/** Mide cuánto se corta el título al entrar con el cursor; si se corta, CSS lo desliza hasta el final. */
export function measureTitle(item: HTMLElement) {
  const title = item.querySelector<HTMLElement>('.chat-title');
  if (!title) return;
  delete title.dataset['long'];
  const hidden = title.scrollWidth - title.clientWidth;
  if (hidden <= 0) return;
  title.style.setProperty('--shift', `-${hidden}px`);
  title.style.setProperty('--slide', `${Math.max(0.4, hidden / SPEED)}s`);
  title.dataset['long'] = '';
}

export function SlidingTitle({ text }: { text: string }) {
  return <span className="chat-title"><span>{text}</span></span>;
}
