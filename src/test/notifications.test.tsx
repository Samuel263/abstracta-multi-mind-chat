import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsDialog } from '@/components/settings-dialog';
import { ChatInterface } from '@/components/chat-interface';
import { shouldNotify } from '@/lib/notifications';
import { settingsStore } from '@/lib/settings-store';

function stubNotification(permission: NotificationPermission, answer: NotificationPermission = permission) {
  const stub = { permission, requestPermission: vi.fn(async () => { stub.permission = answer; return answer; }) };
  vi.stubGlobal('Notification', stub);
  return stub;
}
beforeEach(() => { localStorage.clear(); settingsStore.reset(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); settingsStore.reset(); });
const openPanel = () => { render(<SettingsDialog />); act(() => settingsStore.openPanel()); };
const toggle = () => screen.getByRole('switch', { name: 'Notify me when a reply is ready' });

describe('Notificaciones', () => {
  it('pide permiso al activar y lo guarda si se concede', async () => {
    const stub = stubNotification('default', 'granted');
    openPanel();
    await act(async () => { fireEvent.click(toggle()); });
    expect(stub.requestPermission).toHaveBeenCalledTimes(1);
    expect(settingsStore.get().notifyOnComplete).toBe(true);
  });
  it('no se activa si se rechaza el permiso', async () => {
    stubNotification('default', 'denied');
    openPanel();
    await act(async () => { fireEvent.click(toggle()); });
    expect(settingsStore.get().notifyOnComplete).toBe(false);
    expect(toggle()).toBeDisabled();
  });
  it('avisa solo si está activado, permitido y el usuario no está mirando (o eligió "siempre")', () => {
    stubNotification('granted');
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    const base = { notifyOnComplete: true, notifyWhen: 'background' as const };
    expect(shouldNotify(base, true)).toBe(false);
    expect(shouldNotify(base, false)).toBe(true);
    expect(shouldNotify({ ...base, notifyWhen: 'always' }, true)).toBe(true);
    expect(shouldNotify({ ...base, notifyOnComplete: false }, false)).toBe(false);
  });
  it('el aviso sobre el composer activa las notificaciones y se cierra', async () => {
    stubNotification('default', 'granted');
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    HTMLElement.prototype.animate = vi.fn(() => ({ finished: Promise.resolve() }) as unknown as Animation);
    render(<ChatInterface />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Activar' })); });
    expect(settingsStore.get().notifyOnComplete).toBe(true);
    expect(document.getElementById('notice')?.style.display).toBe('none');
  });
  it('el aviso no aparece si las notificaciones ya están activas', () => {
    stubNotification('granted');
    settingsStore.update({ notifyOnComplete: true });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    render(<ChatInterface />);
    expect(document.getElementById('notice')?.style.display).toBe('none');
  });
});
