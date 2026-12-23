import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

const isRow = (node: Element) => node.classList.contains('chats-item');

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  // jsdom no calcula tamaños: se simulan filas de 31 px una debajo de otra.
  Object.defineProperties(HTMLElement.prototype, {
    clientHeight: { configurable: true, get(this: HTMLElement) { return this.classList.contains('sb-scroll') ? 401 : 0; } },
    offsetHeight: { configurable: true, get(this: HTMLElement) { return isRow(this) ? 31 : 0; } },
    offsetTop: {
      configurable: true,
      get(this: HTMLElement) {
        if (!isRow(this)) return 0;
        return Math.round([...this.parentElement!.children].filter(isRow).indexOf(this) * 31);
      },
    },
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  for (const key of ['clientHeight', 'offsetHeight', 'offsetTop']) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
});

it('«Ver más» muestra todos los chats sin entrar en un bucle de medidas', () => {
  const chats = Array.from({ length: 20 }, (_, index) => ({ id: String(index), title: `Chat ${index}` }));
  render(<ChatInterface chats={chats} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ver más' }));
  expect(document.querySelectorAll('.chats-item')).toHaveLength(20);
});

it('abierta la lista queda un solo botón, «Ver menos», y los antiguos se cargan solos', () => {
  const chats = Array.from({ length: 30 }, (_, index) => ({ id: String(index), title: `Chat ${index}` }));
  const onMoreChats = vi.fn();
  render(<ChatInterface chats={chats} hasMoreChats onMoreChats={onMoreChats} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ver más' }));
  expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Ver menos' })).toBeTruthy();
  expect(onMoreChats).toHaveBeenCalled();
});
