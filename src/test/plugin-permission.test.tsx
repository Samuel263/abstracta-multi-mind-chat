import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { awaitsDecision, trimAfterActions } from '@/lib/plugin-actions';

const confirm = vi.fn(async (_input: unknown) => ({ status: 'created' as const }));
const reject = vi.fn(async (_input: unknown) => ({}));
vi.mock('@/lib/google-calendar.functions', () => ({ confirmCalendarAction: (input: unknown) => confirm(input), loadCalendarEvent: vi.fn(), loadCalendarCard: vi.fn(async () => ({ status: null })), cancelCalendarCard: (input: unknown) => reject(input) }));

beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); confirm.mockClear(); reject.mockClear(); });

const event = (title: string) => `\`\`\`calendar-event\n{"action":"create","title":"${title}","start":"2026-12-24T10:00"}\n\`\`\``;
const reply = { id: '11111111-1111-4111-8111-111111111111', role: 'assistant' as const, content: `${event('Dentista')}\n\n${event('Cena')}` };

describe('permiso de plugin sobre el composer', () => {
  it('muestra una tarjeta a la vez, con su logo, y oculta sugerencias y aviso', async () => {
    const resolved = vi.fn();
    const sendMessage = vi.fn(async () => undefined);
    const { container } = render(<ChatInterface activeId="c1" messages={[reply]} onResolve={resolved} onSend={sendMessage} />);
    const card = await screen.findByRole('region', { name: 'Abstract quiere crear un evento' });
    expect(card.closest('.perm-dock')).not.toBeNull();
    expect(card.querySelector('img')).toHaveAttribute('src', '/plugins/google-calendar.svg');
    expect(card).toHaveTextContent('Dentista');
    expect(container.querySelectorAll('.perm-card')).toHaveLength(1);
    expect(container.querySelector('.cw')).toHaveAttribute('data-permission', 'on');
    // En el chat no queda ninguna tarjeta, y no se puede mandar otra cosa mientras la IA espera.
    expect(container.querySelector('.scroll .cal-card')).toBeNull();
    expect(screen.getByText('Esperando tu respuesta…')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Mensaje' }), { target: { value: 'hola' } });
    expect(screen.getByRole('button', { name: 'Enviar mensaje' })).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Mensaje' }), { target: { value: '' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Confirmar/ })); });
    await waitFor(() => expect(container.querySelector('.perm-card')).toHaveTextContent('Cena'));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(resolved).not.toHaveBeenCalled();
    await act(async () => { fireEvent.keyDown(window, { key: 'Escape' }); });
    expect(reject).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.perm-card')).toBeNull();
    expect(container.querySelector('.cw')).not.toHaveAttribute('data-permission');
    expect(resolved).toHaveBeenCalledTimes(1);
    expect(resolved).toHaveBeenCalledWith(reply.id, [
      expect.objectContaining({ title: 'Nuevo evento «Dentista»', rejected: false, status: 'Evento creado.' }),
      expect.objectContaining({ title: 'Nuevo evento «Cena»', rejected: true }),
    ]);
  });
  it('no vuelve a preguntar si la IA ya terminó el mensaje', () => {
    const { container } = render(<ChatInterface activeId="c1" messages={[{ ...reply, content: `${reply.content}\n\nListo.` }]} />);
    expect(container.querySelector('.perm-card')).toBeNull();
    expect(container.querySelector('.cw')).not.toHaveAttribute('data-permission');
  });
  it('corta lo que el modelo escriba después de la acción', () => {
    const block = event('Dentista');
    expect(trimAfterActions(`Voy.\n\n${block}\nYa quedó.`)).toBe(`Voy.\n\n${block}`);
    expect(awaitsDecision(`Voy.\n\n${block}`)).toBe(true);
    expect(trimAfterActions('Sin acciones.')).toBe('Sin acciones.');
  });
});
