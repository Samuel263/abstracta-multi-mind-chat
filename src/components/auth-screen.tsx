import { useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { isChatId } from '@/lib/chat-rules';
import { supabase } from '@/integrations/supabase/client';

export function AuthScreen() {
  const navigate = useNavigate();
  const [register, setRegister] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    setPending(true);
    const values = new FormData(event.currentTarget);
    const email = String(values.get('email')).trim();
    const password = String(values.get('password'));
    try {
      const result = register
        ? await supabase.auth.signUp({ email, password, options: { data: { display_name: String(values.get('name')).trim() }, emailRedirectTo: window.location.origin } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) { setError(register ? 'No se pudo crear la cuenta. Revisa los datos o prueba con otro correo.' : 'No pudimos iniciar sesión. Revisa tu correo y contraseña.'); return; }
      if (!result.data.session) {
        if (register) setNotice('Revisa tu correo y confirma tu cuenta con el enlace recibido. Después podrás iniciar sesión.');
        else setError('No pudimos iniciar sesión. Inténtalo nuevamente.');
        return;
      }
      const chatId = /^\/c\/([0-9a-f-]{36})$/i.exec(new URLSearchParams(window.location.search).get('redirect') ?? '')?.[1];
      await (chatId && isChatId(chatId) ? navigate({ to: '/c/$chatId', params: { chatId }, replace: true }) : navigate({ to: '/chat', replace: true }));
    } catch { setError('No se pudo conectar. Inténtalo nuevamente.'); }
    finally { setPending(false); }
  }
  return <main className="auth-page">
    <div className="auth-wordmark">Abstract<span>Tu espacio para empezar.</span></div>
    <section className="auth-card">
      <div className="auth-eyebrow">TU WORKSPACE PERSONAL</div>
      <h1>{register ? 'Empieza con Abstract' : 'Qué bueno verte de nuevo'}</h1>
      <p>{register ? 'Una cuenta, un espacio tuyo y una conversación por empezar.' : 'Inicia sesión y continúa en tu espacio.'}</p>
      <div className="auth-tabs" aria-label="Acceso a tu cuenta">
        <button type="button" disabled={pending} aria-pressed={!register} onClick={() => { setRegister(false); setError(''); setNotice(''); }}>Iniciar sesión</button>
        <button type="button" disabled={pending} aria-pressed={register} onClick={() => { setRegister(true); setError(''); setNotice(''); }}>Crear cuenta</button>
      </div>
      <form onSubmit={submit}>
        {register && <label>Tu nombre<input name="name" autoComplete="name" maxLength={80} required placeholder="Cómo te llamas" /></label>}
        <label>Correo electrónico<input name="email" type="email" autoComplete="email" required placeholder="tu@correo.com" /></label>
        <label>Contraseña<input name="password" type="password" minLength={6} autoComplete={register ? 'new-password' : 'current-password'} required placeholder="Al menos 6 caracteres" /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {notice && <p className="setup-note" role="status">{notice}</p>}
        <button className="auth-primary" disabled={pending}>{pending ? 'Un momento…' : register ? 'Crear mi cuenta' : 'Entrar a mi workspace'}<span aria-hidden="true">↗</span></button>
      </form>
      <div className="auth-footnote"><i /> Modo de prueba · Respuestas programadas</div>
    </section>
    <footer className="auth-footer">Un espacio en blanco. Todas tus posibilidades.</footer>
  </main>;
}
