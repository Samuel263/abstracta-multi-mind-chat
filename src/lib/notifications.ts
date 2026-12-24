import { t } from '@/lib/i18n';
import type { Settings } from './settings';

/** `unsupported`: el navegador no tiene notificaciones (p. ej. iOS sin la app instalada). */
export type NotificationState = NotificationPermission | 'unsupported';

export function notificationState(): NotificationState {
  return typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported';
}

/** Debe llamarse desde un clic: los navegadores ignoran o bloquean la petición en otro caso. */
export async function requestNotificationPermission(): Promise<NotificationState> {
  if (notificationState() !== 'default') return notificationState();
  try { return await window.Notification.requestPermission(); }
  catch { return notificationState(); }
}

export function shouldNotify(settings: Pick<Settings, 'notifyOnComplete' | 'notifyWhen'>, sameChat: boolean): boolean {
  if (!settings.notifyOnComplete || notificationState() !== 'granted') return false;
  return settings.notifyWhen === 'always' || !sameChat || document.visibilityState !== 'visible' || !document.hasFocus();
}

export async function notifyReplyReady({ chatId, prompt, onOpen }: { chatId: string; prompt: string; onOpen: () => void }): Promise<void> {
  const title = t('Tu respuesta está lista');
  const options = {
    body: prompt.length > 90 ? `${prompt.slice(0, 89)}…` : prompt,
    icon: '/icons/icon-192.png',
    tag: `chat-${chatId}`,
    data: { url: `/c/${chatId}`, chatId },
  };
  try {
    // Android solo permite notificar desde el service worker (registrado en producción).
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker?.active) { await worker.showNotification(title, options); return; }
    const notification = new window.Notification(title, options);
    notification.onclick = () => { window.focus(); notification.close(); onOpen(); };
  } catch { /* Un aviso que falla nunca debe afectar al chat. */ }
}
