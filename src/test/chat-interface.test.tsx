import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  // jsdom has no graphics context; exercise the existing SVG fallback here.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

function mount() {
  const view = render(<ChatInterface />);
  act(() => { vi.advanceTimersByTime(3500); });
  return view;
}

describe('Imported React interface', () => {
  it('starts with no chats or projects and a personal workspace', () => {
    mount();
    expect(document.querySelector('.app')).toHaveClass('view-home');
    expect(document.querySelector('.chats-item')).toBeNull();
    expect(screen.getByText('Sin chats todavía')).toBeInTheDocument();
    expect(screen.getByText('Sin proyectos todavía')).toBeInTheDocument();
    expect(document.querySelector('.wn')).toHaveTextContent('Mi workspace');
  });

  it('shows the account name and existing owner conversations', () => {
    render(<ChatInterface displayName="Lucía" workspaceName="Lucía" chats={[{ id: 'chat-1', title: 'Mi conversación' }]} activeId="chat-1" messages={[{ id: 'msg-1', role: 'assistant', content: 'Respuesta de prueba' }]} />);
    act(() => { vi.advanceTimersByTime(3500); });
    expect(document.querySelector('.acc-name')).toHaveTextContent('Lucía');
    expect(document.querySelector('.wn')).toHaveTextContent('Lucía');
    expect(screen.getByText('Respuesta de prueba')).toBeInTheDocument();
    expect(document.querySelector('.app')).not.toHaveClass('view-home');
  });

  it('sends the visitor message instead of the imported example', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    render(<ChatInterface onSend={send} />);
    act(() => { vi.advanceTimersByTime(3500); });
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Hola Abstract' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' })); });
    expect(send).toHaveBeenCalledWith('Hola Abstract');
    expect(screen.getByLabelText('Mensaje')).toHaveValue('');
  });

  it('opens and closes the model menu without removing its exit content', () => {
    mount();
    const model = screen.getByRole('button', { name: 'Seleccionar modelo' });
    fireEvent.click(model);
    expect(model).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('mmw')).toHaveClass('open');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(model).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('mmw')).not.toHaveClass('open');
    expect(screen.getByRole('menu', { name: 'Modelo' })).toHaveTextContent('Agregar modelo propio');
  });

  it('preserves the original sidebar shortcut in both directions', () => {
    mount();
    const toggle = screen.getByRole('button', { name: 'Contraer barra lateral' });
    fireEvent.keyDown(document, { key: 'b', ctrlKey: true });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.keyDown(document, { key: 'b', ctrlKey: true });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('resets the advanced panel on reopening without interrupting its exit', () => {
    mount();
    const model = screen.getByRole('button', { name: 'Seleccionar modelo' });
    fireEvent.click(model);
    const panel = document.getElementById('mmw');
    // The advanced state must remain mounted during the closing animation.
    panel?.classList.add('adv');
    fireEvent.click(document.body);
    expect(panel).not.toHaveClass('open');
    expect(panel).toHaveClass('adv');
    fireEvent.click(model);
    expect(panel).toHaveClass('open');
    expect(panel).not.toHaveClass('adv');
  });

  it('preserves the original light and dark theme toggle', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar tema' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar tema' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('cleans up document shortcuts when React unmounts', () => {
    const first = mount();
    first.unmount();
    mount();
    fireEvent.keyDown(document, { key: 'b', ctrlKey: true });
    expect(screen.getByRole('button', { name: 'Expandir barra lateral' })).toHaveAttribute('aria-expanded', 'false');
  });
});
