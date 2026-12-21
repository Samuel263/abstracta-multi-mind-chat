import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthScreen } from '@/components/auth-screen';
const { signUp, signInWithOAuth, navigate } = vi.hoisted(() => ({ signUp: vi.fn(), signInWithOAuth: vi.fn(), navigate: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signUp, signInWithOAuth, signInWithPassword: vi.fn() } } }));
afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());
function submitRegistration() {
  render(<AuthScreen />);
  fireEvent.click(screen.getByRole('button', { name: 'Regístrate' }));
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Ana' } });
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'ana@example.com' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'test-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
}
describe('Personal account registration', () => {
  it('offers enabled registration fields', () => {
    render(<AuthScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Regístrate' }));
    expect(screen.getByLabelText('Nombre')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeDisabled();
    expect(signUp).not.toHaveBeenCalled();
  });
  it('opens the workspace when registration returns a session', async () => {
    signUp.mockResolvedValue({ data: { session: {} }, error: null });
    submitRegistration();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/', replace: true }));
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

describe('Google sign-in', () => {
  it('starts the Google OAuth flow from the login screen', () => {
    signInWithOAuth.mockResolvedValue({ data: {}, error: null });
    render(<AuthScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar con Google' }));
    expect(signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${window.location.origin}/` } });
  });
  it('labels the Google button for registration', () => {
    render(<AuthScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Regístrate' }));
    expect(screen.getByRole('button', { name: 'Registrarse con Google' })).toBeInTheDocument();
  });
  it('shows an error when Google cannot start', async () => {
    signInWithOAuth.mockResolvedValue({ data: {}, error: { message: 'Provider disabled' } });
    render(<AuthScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar con Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo continuar con Google');
  });
});
