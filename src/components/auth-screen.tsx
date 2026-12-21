import { useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { isChatId } from '@/lib/chat-rules';
import { EyeIcon } from './eye-icon';
import { supabase } from '@/integrations/supabase/client';

export function AuthScreen() {
  const navigate = useNavigate();
  const [register, setRegister] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    setPending(true);
    try {
      const result = register
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim() }, emailRedirectTo: window.location.origin } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) { setError(register ? 'No se pudo crear la cuenta. Revisa los datos o prueba con otro correo.' : 'No pudimos iniciar sesión. Revisa tu correo y contraseña.'); return; }
      if (!result.data.session) {
        if (register) setNotice('Revisa tu correo y confirma tu cuenta con el enlace recibido. Después podrás iniciar sesión.');
        else setError('No pudimos iniciar sesión. Inténtalo nuevamente.');
        return;
      }
      const chatId = /^\/c\/([0-9a-f-]{36})$/i.exec(new URLSearchParams(window.location.search).get('redirect') ?? '')?.[1];
      await (chatId && isChatId(chatId) ? navigate({ to: '/c/$chatId', params: { chatId }, replace: true }) : navigate({ to: '/', replace: true }));
    } catch { setError('No se pudo conectar. Inténtalo nuevamente.'); }
    finally { setPending(false); }
  }
  const complete = email.trim() !== '' && password.length >= 6 && (!register || name.trim() !== '');
  return <main className="login">
    <section className="login-box">
      <span className="login-logo" role="img" aria-label="Abstract" />
      <h1>{register ? 'Crea tu cuenta' : 'Bienvenido de nuevo'}</h1>
      <form onSubmit={submit}>
        {register && <><label htmlFor="auth-name">Nombre</label><input id="auth-name" name="name" autoComplete="name" maxLength={80} required value={name} onChange={e => setName(e.target.value)} /></>}
        <label htmlFor="auth-email">Correo</label>
        <input id="auth-email" name="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        <label htmlFor="auth-password">Contraseña</label>
        <div className="login-password">
          <input id="auth-password" name="password" type={visible ? 'text' : 'password'} minLength={6} autoComplete={register ? 'new-password' : 'current-password'} required value={password} onChange={e => setPassword(e.target.value)} />
          <button type="button" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={visible} onClick={() => setVisible(!visible)}><EyeIcon off={visible} /></button>
        </div>
        {register && <small>Mínimo 6 caracteres.</small>}
        {error && <p className="login-error" role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className="login-submit" disabled={pending || !complete}>{pending ? 'Un momento…' : register ? 'Crear cuenta' : 'Iniciar sesión'}</button>
      </form>
      <p className="login-switch">{register ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?'} <button type="button" disabled={pending} onClick={() => { setRegister(!register); setVisible(false); setError(''); setNotice(''); }}>{register ? 'Inicia sesión' : 'Regístrate'}</button></p>
    </section>
  </main>;
}
