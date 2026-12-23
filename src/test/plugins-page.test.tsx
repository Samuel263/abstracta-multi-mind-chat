import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Página de plugins', () => {
  it('se abre desde la barra lateral y ocupa el lugar del chat', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const open = vi.fn();
    render(<ChatInterface onPlugins={open} page={<section className="page">contenido</section>} />);
    const item = screen.getByRole('button', { name: 'Plugins' });
    fireEvent.click(item);
    expect(open).toHaveBeenCalled();
    expect(item.getAttribute('aria-current')).toBe('page');
    expect(document.querySelector('.app>.page')).toBeTruthy();
    expect(document.querySelector('.app>.main')).toBeTruthy();
  });
});
