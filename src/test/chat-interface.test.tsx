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

  it('clears the draft immediately and restores it if sending fails', async () => {
    let reject: (error: Error) => void = () => undefined;
    const send = vi.fn().mockReturnValue(new Promise<void>((_, fail) => { reject = fail; }));
    render(<ChatInterface onSend={send} />);
    act(() => { vi.advanceTimersByTime(3500); });
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'No se pierde' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' })); });
    expect(screen.getByLabelText('Mensaje')).toHaveValue('');
    await act(async () => { reject(new Error('fallo')); });
    expect(screen.getByLabelText('Mensaje')).toHaveValue('No se pierde');
  });

  it('does not send twice while a message is in flight or while composing with an IME', async () => {
    const send = vi.fn().mockReturnValue(new Promise<void>(() => undefined));
    render(<ChatInterface onSend={send} />);
    act(() => { vi.advanceTimersByTime(3500); });
    const input = screen.getByLabelText('Mensaje');
    fireEvent.change(input, { target: { value: 'Hola' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(send).not.toHaveBeenCalled();
    await act(async () => { fireEvent.keyDown(input, { key: 'Enter' }); fireEvent.keyDown(input, { key: 'Enter' }); });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('turns the send button solid only when there is text to send', () => {
    render(<ChatInterface onSend={vi.fn()} />);
    act(() => { vi.advanceTimersByTime(3500); });
    const button = screen.getByRole('button', { name: 'Enviar mensaje' });
    expect(button).not.toHaveClass('ready');
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Hola' } });
    expect(button).toHaveClass('ready');
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: '   ' } });
    expect(button).not.toHaveClass('ready');
  });

  it('renders markdown in assistant and user messages', () => {
    render(<ChatInterface activeId="c" chats={[{ id: 'c', title: 'Chat' }]} messages={[
      { id: '1', role: 'user', content: 'Quiero **negrita** y `código`' },
      { id: '2', role: 'assistant', content: '# Título\n\n- uno\n- dos\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```js\nconst x = 1;\n```' },
    ]} />);
    act(() => { vi.advanceTimersByTime(3500); });
    expect(document.querySelector('.bubble strong')).toHaveTextContent('negrita');
    expect(document.querySelector('.bubble code')).toHaveTextContent('código');
    expect(document.querySelector('.msg h1')).toHaveTextContent('Título');
    expect(document.querySelectorAll('.msg li')).toHaveLength(2);
    expect(document.querySelector('.msg .md-table table td')).toHaveTextContent('1');
    expect(document.querySelector('.msg pre code')).toHaveTextContent('const x = 1;');
  });

  it('treats message markdown as untrusted: no raw HTML, safe links, no remote images', () => {
    render(<ChatInterface activeId="c" chats={[{ id: 'c', title: 'Chat' }]} messages={[
      { id: '1', role: 'assistant', content: '<script>window.__pwned=1</script>\n\nTexto <b>html</b> [ok](https://example.com) [mal](javascript:alert(1)) ![logo](https://evil.test/p.png)' },
    ]} />);
    act(() => { vi.advanceTimersByTime(3500); });
    const msg = document.querySelector('.msg') as HTMLElement;
    expect(msg.querySelector('script')).toBeNull();
    expect(msg.querySelector('b')).toBeNull();
    expect(msg.querySelector('img')).toBeNull();
    expect(msg).toHaveTextContent('logo');
    const links = [...msg.querySelectorAll('a')];
    expect(links.find(a => a.getAttribute('href') === 'https://example.com')).toHaveAttribute('target', '_blank');
    expect(links.find(a => a.getAttribute('href') === 'https://example.com')?.getAttribute('rel')).toContain('noopener');
    expect(links.some(a => /^javascript:/i.test(a.getAttribute('href') ?? ''))).toBe(false);
  });

  it('shows the sent message right away and leaves the welcome view while it is pending', () => {
    render(<ChatInterface pendingText="Mensaje en camino" pending />);
    act(() => { vi.advanceTimersByTime(3500); });
    expect(document.querySelector('.app')).not.toHaveClass('view-home');
    expect(screen.getByText('Mensaje en camino')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Pensando…');
  });

  it('keeps existing words stable and fades only newly streamed words', () => {
    const view = render(<ChatInterface pendingText="Hola" pending streamingText="Hola" />);
    act(() => { vi.advanceTimersByTime(3500); });
    const first = document.querySelector('.stream-token');
    expect(first).toHaveTextContent('Hola');
    expect(screen.queryByRole('status')).toBeNull();
    view.rerender(<ChatInterface pendingText="Hola" pending streamingText="Hola mundo" />);
    const words = document.querySelectorAll('.stream-token');
    expect(words).toHaveLength(2);
    expect(words[0]).toBe(first);
    expect(words[1]).toHaveTextContent('mundo');
    expect(words[1]).toHaveClass('stream-token');
  });

  it('offers a shapes icon and "Add provider" without a provider, with no sparkles icon', () => {
    mount();
    const model = screen.getByRole('button', { name: 'Seleccionar modelo' });
    expect(model).toHaveClass('empty');
    expect(model).toHaveTextContent('Add provider');
    expect(model.querySelector('svg.model-plus')).not.toBeNull();
    expect(model.querySelector('path[d^="M12 3l1.9"]')).toBeNull();
  });

  it('shows an informational workspace notice with its real letter icon and no menu', () => {
    render(<ChatInterface workspaceName="Lucía" />);
    act(() => { vi.advanceTimersByTime(3500); });
    const notice = document.querySelector('.wspick') as HTMLElement;
    expect(notice.tagName).toBe('DIV');
    expect(notice.querySelector('.wi')).toHaveTextContent('L');
    expect(notice.querySelector('svg')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Seleccionar workspace' })).toBeNull();
    expect(screen.queryByRole('menu')).not.toHaveClass('workspace-menu');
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

  it('follows the system theme when no theme has been saved', () => {
    localStorage.removeItem('theme');
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query.includes('prefers-color-scheme: light'), media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
    try {
      mount();
      expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    } finally {
      window.matchMedia = original;
    }
  });

  it('cleans up document shortcuts when React unmounts', () => {
    const first = mount();
    first.unmount();
    mount();
    fireEvent.keyDown(document, { key: 'b', ctrlKey: true });
    expect(screen.getByRole('button', { name: 'Expandir barra lateral' })).toHaveAttribute('aria-expanded', 'false');
  });
});
