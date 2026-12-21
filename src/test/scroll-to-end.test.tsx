import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('Botón para ir al final del chat', () => {
  it('aparece al subir, lleva al final y desaparece al llegar', () => {
    render(<ChatInterface activeId="chat-1" messages={[{ id: 'm1', role: 'assistant', content: 'Hola' }]} />);
    act(() => { vi.advanceTimersByTime(3500); });
    const box = document.getElementById('scroll') as HTMLDivElement;
    Object.defineProperties(box, { scrollHeight: { value: 2000 }, clientHeight: { value: 500 } });
    const scrollTo = vi.fn();
    box.scrollTo = scrollTo;
    expect(screen.queryByRole('button', { name: 'Ir al final del chat' })).toBeNull();
    box.scrollTop = 100;
    fireEvent.scroll(box);
    fireEvent.click(screen.getByRole('button', { name: 'Ir al final del chat' }));
    expect(document.querySelector('.to-end')).toHaveClass('show');
    expect(scrollTo).toHaveBeenCalledWith({ top: 2000, behavior: 'smooth' });
    box.scrollTop = 1500;
    fireEvent.scroll(box);
    expect(screen.queryByRole('button', { name: 'Ir al final del chat' })).toBeNull();
  });
});
