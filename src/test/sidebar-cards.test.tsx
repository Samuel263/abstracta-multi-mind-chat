import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { SidebarCards } from '@/components/sidebar-cards';
import { settingsStore } from '@/lib/settings-store';

beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); settingsStore.reset(); });

describe('Tarjetas y chats de la barra lateral', () => {
  it('se abren al pasar el cursor y se contraen al salir', () => {
    const { container } = render(<SidebarCards />);
    const stack = container.firstElementChild as HTMLElement;
    fireEvent.pointerEnter(stack, { pointerType: 'mouse' });
    expect(stack).toHaveClass('open');
    fireEvent.pointerLeave(stack, { pointerType: 'mouse' });
    expect(stack).not.toHaveClass('open');
  });
  it('cada tarjeta ejecuta su acción', () => {
    render(<SidebarCards />);
    fireEvent.click(screen.getByRole('button', { name: /Personaliza Abstract/ }));
    expect(settingsStore.getSnapshot()).toMatchObject({ open: true, section: 'appearance' });
  });
  it('corta la lista de chats con "Ver más" sin esconder el chat abierto', () => {
    const chats = Array.from({ length: 9 }, (_, i) => ({ id: String(i), title: `Chat ${i}` }));
    render(<ChatInterface chats={chats} activeId="8" />);
    const shown = () => document.querySelectorAll('.chats-item').length;
    expect(shown()).toBe(6);
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Ver más' })); });
    expect(shown()).toBe(9);
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Ver menos' })); });
    expect(shown()).toBe(6);
  });
});
