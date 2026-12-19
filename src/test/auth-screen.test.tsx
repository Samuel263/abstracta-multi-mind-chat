import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthScreen } from '@/components/auth-screen';
const { signUp, navigate } = vi.hoisted(() => ({ signUp: vi.fn(), navigate: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signUp, signInWithPassword: vi.fn() } } }));
afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());
function submitRegistration() {
  render(<AuthScreen />);
  fireEvent.click(screen.getByRole('button', { name: /^Crear cuenta$/ }));
  fireEvent.change(screen.getByLabelText('Tu nombre'), { target: { value: 'Ana' } });
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'ana@example.com' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'test-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear mi cuenta' }));
}
describe('Personal account registration', () => {
  it('offers enabled registration fields', () => {
    render(<AuthScreen />);
    fireEvent.click(screen.getByRole('button', { name: /^Crear cuenta$/ }));
    expect(screen.getByLabelText('Tu nombre')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear mi cuenta' })).toBeEnabled();
    expect(signUp).not.toHaveBeenCalled();
  });
  it('opens the workspace when registration returns a session', async () => {
    signUp.mockResolvedValue({ data: { session: {} }, error: null });
    submitRegistration();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/chat', replace: true }));
    expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ email: 'ana@example.com', options: expect.objectContaining({ data: { display_name: 'Ana' } }) }));
  });
  it('asks to confirm email without navigating when no session is returned', async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    submitRegistration();
    expect(await screen.findByRole('status')).toHaveTextContent('Revisa tu correo');
    expect(navigate).not.toHaveBeenCalled();
  });
  it('does not navigate when registration fails', async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: { message: 'Rejected' } });
    submitRegistration();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo crear la cuenta');
    expect(navigate).not.toHaveBeenCalled();
  });
});
