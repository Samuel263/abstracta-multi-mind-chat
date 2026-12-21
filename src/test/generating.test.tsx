import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

describe('respuesta en curso', () => {
  it('anima el chat en la barra lateral y cambia enviar por detener', () => {
    const onStop = vi.fn();
    render(<ChatInterface activeId="c" chats={[{ id: 'c', title: 'Mi chat' }]} generating={{ chatId: 'c', text: 'Hola' }} pending onStop={onStop} />);
    expect(screen.getByRole('status', { name: 'Generando respuesta' }).children).toHaveLength(4);
    expect(screen.queryByRole('button', { name: 'Enviar mensaje' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Detener generación' }));
    expect(onStop).toHaveBeenCalled();
  });

  it('muestra un item provisional para un chat nuevo', () => {
    render(<ChatInterface generating={{ chatId: null, text: 'Primer mensaje' }} />);
    expect(screen.getByRole('button', { name: /Primer mensaje/ })).toBeTruthy();
  });
});
