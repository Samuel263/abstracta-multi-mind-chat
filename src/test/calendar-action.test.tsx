import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MessageMarkdown } from '@/components/message-markdown';
import { eventBody, parseCalendarAction } from '@/lib/calendar-action';

const confirm = vi.fn(async (_input: unknown) => ({ status: 'created' as const }));
const load = vi.fn(async (_input: unknown) => ({ status: 'cancelled' as const }));
vi.mock('@/lib/google-calendar.functions', () => ({ confirmCalendarAction: (input: unknown) => confirm(input), loadCalendarEvent: vi.fn(), loadCalendarCard: (input: unknown) => load(input), cancelCalendarCard: vi.fn() }));
afterEach(() => { cleanup(); confirm.mockClear(); });

const block = (json: string) => `Listo:\n\n\`\`\`calendar-event\n${json}\n\`\`\``;
const json = '{"action":"create","title":"Dentista","start":"2026-12-24T23:30"}';

describe('acciones de calendario', () => {
  it('rechaza propuestas incompletas o con invitados', () => {
    expect(parseCalendarAction('{"action":"create","title":"x"}')).toBeNull();
    expect(parseCalendarAction('{"action":"update","title":"x"}')).toBeNull();
    expect(parseCalendarAction('{"action":"create","title":"x","start":"2026-12-24","attendees":[]}')).toBeNull();
    expect(parseCalendarAction('{"action":"create","title":"x","start":"2026-12-24T10:00","end":"2026-12-24T09:00"}')).toBeNull();
  });
  it('completa el término: una hora, o el día siguiente si es de día completo', () => {
    expect(eventBody(parseCalendarAction(json)!, 'America/Santiago')['end']).toMatchObject({ dateTime: '2026-12-25T00:30:00', timeZone: 'America/Santiago' });
    expect(eventBody(parseCalendarAction('{"action":"create","title":"x","start":"2026-12-31"}')!, 'UTC')['end']).toMatchObject({ date: '2027-01-01' });
  });
  it('no guarda nada hasta confirmar', async () => {
    render(<MessageMarkdown text={block(json)} />);
    expect(screen.getByText('Dentista')).toBeTruthy();
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(screen.getByText('Evento creado.')).toBeTruthy());
    expect(confirm).toHaveBeenCalledTimes(1);
  });
  it('no permite confirmar mientras llega la respuesta', () => {
    render(<MessageMarkdown text={block(json)} streaming />);
    expect((screen.getByRole('button', { name: 'Confirmar' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('recuerda lo que se hizo con la tarjeta de un mensaje guardado', async () => {
    render(<MessageMarkdown text={block(json)} messageId="11111111-1111-4111-8111-111111111111" />);
    await waitFor(() => expect(screen.getByText('Cancelado.')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull();
  });
});
