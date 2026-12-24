import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings } from '@/lib/settings';
import { SETTINGS_KEY, settingsStore, type SettingsAdapter } from '@/lib/settings-store';
import { SettingsDialog } from '@/components/settings-dialog';
import { ChatInterface } from '@/components/chat-interface';

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); document.documentElement.removeAttribute('data-font'); settingsStore.reset(); });
afterEach(() => { cleanup(); settingsStore.reset(); vi.useRealTimers(); });
const flush = async (ms = 600) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

describe('Ajustes', () => {
  it('valores inválidos o desconocidos vuelven al predeterminado sin romper los demás', () => {
    expect(parseSettings({ theme: 'neon', fontSize: 99, enterToSend: false, otro: 1 })).toEqual({ ...DEFAULT_SETTINGS, enterToSend: false });
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings([1])).toEqual(DEFAULT_SETTINGS);
  });
  it('aplica y guarda en el dispositivo al instante', () => {
    settingsStore.update({ theme: 'light', font: 'serif', fontSize: 16 });
    const root = document.documentElement;
    expect(root.getAttribute('data-theme')).toBe('light');
    expect(root.getAttribute('data-font')).toBe('serif');
    expect(root.style.getPropertyValue('--chat-fs')).toBe('16px');
    expect(localStorage.getItem('theme')).toBe('light');
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toMatchObject({ theme: 'light', font: 'serif', fontSize: 16 });
  });
  it('tema "system" borra la clave de tema para seguir al sistema', () => {
    settingsStore.update({ theme: 'dark' }); expect(localStorage.getItem('theme')).toBe('dark');
    settingsStore.update({ theme: 'system' }); expect(localStorage.getItem('theme')).toBeNull();
  });
  it('al iniciar sesión manda lo guardado en la cuenta', async () => {
    const cloud: SettingsAdapter = { load: async () => ({ available: true, settings: { theme: 'dark', enterToSend: false } }), save: vi.fn(async () => ({ available: true })) };
    await settingsStore.connect(cloud);
    expect(settingsStore.get()).toMatchObject({ theme: 'dark', enterToSend: false });
    expect(settingsStore.getSnapshot().sync).toBe('synced');
    expect(cloud.save).not.toHaveBeenCalled();
  });
  it('si la cuenta no tiene ajustes, sube los del dispositivo', async () => {
    settingsStore.update({ fontSize: 16 });
    const save = vi.fn(async () => ({ available: true }));
    await settingsStore.connect({ load: async () => ({ available: true, settings: null }), save });
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ fontSize: 16 }));
  });
  it('guarda en la cuenta tras un cambio, agrupando cambios seguidos', async () => {
    const save = vi.fn(async () => ({ available: true }));
    await settingsStore.connect({ load: async () => ({ available: true, settings: {} }), save });
    settingsStore.update({ theme: 'light' }); settingsStore.update({ font: 'mono' });
    await flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ theme: 'light', font: 'mono' }));
  });
  it('si la tabla no existe sigue funcionando en el dispositivo y lo avisa', async () => {
    await settingsStore.connect({ load: async () => ({ available: false, settings: null }), save: vi.fn() });
    expect(settingsStore.getSnapshot().sync).toBe('unavailable');
    settingsStore.update({ theme: 'light' });
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).theme).toBe('light');
  });
  it('un error de red al guardar no pierde el cambio local', async () => {
    await settingsStore.connect({ load: async () => ({ available: true, settings: {} }), save: vi.fn().mockRejectedValue(new Error('x')) });
    settingsStore.update({ enterToSend: false }); await flush();
    expect(settingsStore.getSnapshot().sync).toBe('error');
    expect(settingsStore.get().enterToSend).toBe(false);
  });
});

describe('Panel de ajustes', () => {
  it('se abre desde el store, cambia de sección y guarda cambios', () => {
    render(<SettingsDialog />);
    act(() => settingsStore.openPanel());
    expect(screen.getByRole('heading', { name: 'General' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Apariencia' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Claro' }));
    expect(settingsStore.get().theme).toBe('light');
    fireEvent.change(screen.getByLabelText('Tamaño de letra'), { target: { value: '16' } });
    expect(settingsStore.get().fontSize).toBe(16);
    fireEvent.click(screen.getByRole('button', { name: 'Modelos y uso' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Cambio automático de modelo' }));
    expect(settingsStore.get().autoFailover).toBe(false);
  });
  it('la búsqueda filtra los ajustes de todas las secciones', () => {
    render(<SettingsDialog />);
    act(() => settingsStore.openPanel());
    fireEvent.change(screen.getByLabelText('Buscar ajustes'), { target: { value: 'fallback' } });
    expect(screen.getByRole('switch', { name: 'Cambio automático de modelo' })).toBeInTheDocument();
    expect(screen.queryByText('Enviar con Enter')).toBeNull();
    fireEvent.change(screen.getByLabelText('Buscar ajustes'), { target: { value: 'zzzz' } });
    expect(screen.getByText('Ningún ajuste coincide con tu búsqueda.')).toBeInTheDocument();
  });
  it('Ctrl+, abre el panel', () => {
    render(<SettingsDialog />);
    fireEvent.keyDown(document, { key: ',', ctrlKey: true });
    expect(settingsStore.getSnapshot().open).toBe(true);
  });
});

describe('Saludo de la pantalla de inicio', () => {
  it('muestra un saludo por hora y respeta el ajuste del nombre', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    render(<ChatInterface displayName="Ana Pérez" />);
    act(() => { vi.advanceTimersByTime(3500); });
    const title = () => document.getElementById('homeTitle')?.textContent ?? '';
    expect(title()).toMatch(/^(Good|Morning|Coffee|Rise|Afternoon|Hope|Evening|How|What|Hello)/);
    expect(title()).not.toContain('Pérez');
    act(() => settingsStore.update({ showNameInGreeting: false }));
    expect(title()).not.toContain('Ana');
    expect(title().length).toBeGreaterThan(3);
    vi.restoreAllMocks();
  });
});
