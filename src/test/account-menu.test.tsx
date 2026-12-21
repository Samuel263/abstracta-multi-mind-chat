import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';

describe('menú de usuario', () => {
  it('muestra el correo arriba y entrega la foto elegida', async () => {
    const onAvatarChange = vi.fn();
    render(<ChatInterface email="lucia@example.com" onAvatarChange={onAvatarChange} />);
    const file = new File(['x'], 'foto.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Foto de perfil'), { target: { files: [file] } });
    expect(onAvatarChange).toHaveBeenCalledWith(file);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Account menu' }), { key: 'Enter' });
    const label = await screen.findByText('lucia@example.com');
    expect(label.closest('[role="menu"]')?.firstElementChild).toBe(label);
  });
});
