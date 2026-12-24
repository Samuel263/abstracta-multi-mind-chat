import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { settingsStore } from '@/lib/settings-store';

afterEach(() => act(() => settingsStore.reset()));

describe('cuenta', () => {
  it('muestra el correo arriba del menú, sin opciones de foto', async () => {
    render(<ChatInterface email="lucia@example.com" />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Menú de la cuenta' }), { key: 'Enter' });
    const label = await screen.findByText('lucia@example.com');
    expect(label.closest('[role="menu"]')?.firstElementChild).toBe(label);
    expect(screen.queryByText(/foto|photo/i)).toBeNull();
  });

  it('permite cambiar la foto desde Settings > Profile', () => {
    const onAvatarChange = vi.fn();
    render(<ChatInterface email="lucia@example.com" onAvatarChange={onAvatarChange} />);
    act(() => settingsStore.openPanel('account'));
    const file = new File(['x'], 'foto.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Profile photo'), { target: { files: [file] } });
    expect(onAvatarChange).toHaveBeenCalledWith(file);
  });
});
