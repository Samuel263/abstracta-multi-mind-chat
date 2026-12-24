import { t } from '@/lib/i18n';
import { useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { isChatId } from '@/lib/chat-rules';
import { EyeIcon } from './eye-icon';
import { supabase } from '@/integrations/supabase/client';

function redirectChatId() {
  const chatId = /^\/c\/([0-9a-f-]{36})$/i.exec(new URLSearchParams(window.location.search).get('redirect') ?? '')?.[1];
  return chatId && isChatId(chatId) ? chatId : undefined;
}

function GoogleIcon() {
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>;
}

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
      if (result.error) { setError(register ? t('No se pudo crear la cuenta. Revisa los datos o prueba con otro correo.') : t('No pudimos iniciar sesión. Revisa tu correo y contraseña.')); return; }
      if (!result.data.session) {
        if (register) setNotice(t('Revisa tu correo y confirma tu cuenta con el enlace recibido. Después podrás iniciar sesión.'));
        else setError(t('No pudimos iniciar sesión. Inténtalo nuevamente.'));
        return;
      }
      const chatId = redirectChatId();
      await (chatId ? navigate({ to: '/c/$chatId', params: { chatId }, replace: true }) : navigate({ to: '/', replace: true }));
    } catch { setError(t('No se pudo conectar. Inténtalo nuevamente.')); }
    finally { setPending(false); }
  }
  async function google() {
    setError(''); setNotice(''); setPending(true);
    try {
      const chatId = redirectChatId();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${chatId ? `/c/${chatId}` : '/'}` } });
      if (oauthError) { setError(t('No se pudo continuar con Google. Inténtalo nuevamente.')); setPending(false); }
    } catch { setError(t('No se pudo conectar. Inténtalo nuevamente.')); setPending(false); }
  }
  const complete = email.trim() !== '' && password.length >= 6 && (!register || name.trim() !== '');
  return <main className="login">
    <section className="login-box">
      <span className="login-logo" role="img" aria-label="Abstract" />
      <h1>{register ? t('Crea tu cuenta') : t('Bienvenido de nuevo')}</h1>
      <button className="login-google" type="button" disabled={pending} onClick={() => void google()}><GoogleIcon />{register ? t('Registrarse con Google') : t('Continuar con Google')}</button>
      <div className="login-or" role="separator"><span>{t('o')}</span></div>
      <form onSubmit={submit}>
        {register && <><label htmlFor="auth-name">{t("Nombre")}</label><input id="auth-name" name="name" autoComplete="name" maxLength={80} required value={name} onChange={e => setName(e.target.value)} /></>}
        <label htmlFor="auth-email">{t("Correo")}</label>
        <input id="auth-email" name="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        <label htmlFor="auth-password">{t("Contraseña")}</label>
        <div className="login-password">
          <input id="auth-password" name="password" type={visible ? 'text' : 'password'} minLength={6} autoComplete={register ? 'new-password' : 'current-password'} required value={password} onChange={e => setPassword(e.target.value)} />
          <button type="button" aria-label={visible ? t('Ocultar contraseña') : t('Mostrar contraseña')} aria-pressed={visible} onClick={() => setVisible(!visible)}><EyeIcon off={visible} /></button>
        </div>
        {register && <small>{t("Mínimo 6 caracteres.")}</small>}
        {error && <p className="login-error" role="alert">{t(error)}</p>}
        {notice && <p role="status">{t(notice)}</p>}
        <button className="login-submit" disabled={pending || !complete}>{pending ? t('Un momento…') : register ? t('Crear cuenta') : t('Iniciar sesión')}</button>
      </form>
      <p className="login-switch">{register ? t('¿Ya tienes cuenta?') : t('¿No tienes cuenta?')} <button type="button" disabled={pending} onClick={() => { setRegister(!register); setVisible(false); setError(''); setNotice(''); }}>{register ? t('Inicia sesión') : t('Regístrate')}</button></p>
    </section>
  </main>;
}
