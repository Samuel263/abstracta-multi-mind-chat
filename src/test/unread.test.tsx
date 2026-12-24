import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Mensajes sin leer', () => {
  it('solo el chat sin leer muestra el punto', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    render(<ChatInterface chats={[{ id: 'a', title: 'Nuevo', unread: true }, { id: 'b', title: 'Visto' }]} />);
    expect(screen.getAllByRole('img', { name: 'Sin leer' })).toHaveLength(1);
  });
});
