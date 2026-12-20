import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('Barra lateral', () => {
  it('los títulos largos van en un span (para cortarse con "…") y muestran el título completo al pasar el mouse', () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const title = 'Cual es el capitulo mejor valorado del mentalista';
    render(<ChatInterface chats={[{ id: '1', title }]} />);
    act(() => { vi.advanceTimersByTime(3500); });
    const item = screen.getByTitle(title);
    expect(item.querySelector('span')).toHaveTextContent(title);
  });
  it('ya no hay botones sueltos de tema ni de cerrar sesión: están en el menú de perfil y en Settings', () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    render(<ChatInterface />);
    act(() => { vi.advanceTimersByTime(3500); });
    expect(screen.queryByRole('button', { name: 'Cambiar tema' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument();
  });
});
