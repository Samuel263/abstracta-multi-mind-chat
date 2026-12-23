import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

const messages = [
  { id: 'u1', role: 'user', content: 'Uno' }, { id: 'a1', role: 'assistant', content: 'Primera' },
  { id: 'u2', role: 'user', content: 'Dos' }, { id: 'a2', role: 'assistant', content: 'Segunda' },
] as const;

describe('Puntos de las respuestas', () => {
  it('dibuja uno por respuesta de la IA, marca la última al final y salta a la elegida', () => {
    render(<ChatInterface activeId="chat-1" messages={[...messages]} />);
    act(() => { vi.advanceTimersByTime(3500); });
    const box = document.getElementById('scroll') as HTMLDivElement;
    Object.defineProperties(box, { scrollHeight: { value: 2000 }, clientHeight: { value: 500 } });
    box.scrollTo = vi.fn();
    const dots = screen.getAllByRole('button', { name: /Ir a la respuesta/ });
    expect(dots).toHaveLength(2);
    box.scrollTop = 1500;
    fireEvent.scroll(box);
    expect(dots[1]).toHaveAttribute('aria-current', 'true');
    fireEvent.click(dots[0]!);
    expect(box.scrollTo).toHaveBeenCalled();
    expect(dots[0]).toHaveAttribute('aria-current', 'true');
  });
  it('no aparecen con una sola respuesta', () => {
    render(<ChatInterface activeId="chat-1" messages={messages.slice(0, 2)} />);
    expect(screen.queryByRole('navigation', { name: 'Respuestas de la IA' })).toBeNull();
  });
});
