import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

const isRow = (node: Element) => node.classList.contains('chats-item');

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  // jsdom no calcula tamaños: se simulan filas de 31 px separadas por el margen --spread.
  Object.defineProperties(HTMLElement.prototype, {
    clientHeight: { configurable: true, get(this: HTMLElement) { return this.classList.contains('sb-scroll') ? 401 : 0; } },
    offsetHeight: { configurable: true, get(this: HTMLElement) { return isRow(this) ? 31 : 0; } },
    offsetTop: {
      configurable: true,
      get(this: HTMLElement) {
        if (!isRow(this)) return 0;
        const spread = parseFloat(this.parentElement!.style.getPropertyValue('--spread')) || 0;
        return Math.round([...this.parentElement!.children].filter(isRow).indexOf(this) * (31 + spread));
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
