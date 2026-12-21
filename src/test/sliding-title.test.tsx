import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

describe('títulos largos', () => {
  it('prepara el deslizamiento solo si el título se corta, sin tooltip', () => {
    render(<ChatInterface chats={[{ id: 'c', title: 'Un nombre de chat muy largo' }]} />);
    const item = screen.getByRole('button', { name: 'Un nombre de chat muy largo' });
    const title = item.querySelector<HTMLElement>('.chat-title')!;
    fireEvent.pointerEnter(item);
    expect(title.hasAttribute('data-long')).toBe(false);
    Object.defineProperty(title, 'scrollWidth', { value: 300 });
    Object.defineProperty(title, 'clientWidth', { value: 200 });
    fireEvent.pointerEnter(item);
    expect(title.style.getPropertyValue('--shift')).toBe('-100px');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
