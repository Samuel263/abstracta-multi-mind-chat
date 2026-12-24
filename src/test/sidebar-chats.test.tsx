import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Chats de la barra lateral', () => {
  it('corta la lista de chats con "Ver más" sin esconder el chat abierto', () => {
    const chats = Array.from({ length: 9 }, (_, i) => ({ id: String(i), title: `Chat ${i}` }));
    render(<ChatInterface chats={chats} activeId="8" />);
    const shown = () => document.querySelectorAll('.chats-item').length;
    expect(shown()).toBe(5);
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Ver más' })); });
    expect(shown()).toBe(9);
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Ver menos' })); });
    expect(shown()).toBe(5);
  });
});
