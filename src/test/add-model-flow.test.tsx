import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { testModelAdapter } from './model-test-adapter';
import { modelStore } from '@/lib/model-store';

const detect = vi.fn();
beforeEach(async () => {
  vi.useFakeTimers();
  localStorage.clear();
  modelStore.setOwner(null); modelStore.closeAdd();
  await modelStore.connect('test', testModelAdapter());
  detect.mockReset();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { cleanup(); modelStore.closeAdd(); vi.restoreAllMocks(); vi.useRealTimers(); });

function mount() {
  render(<ChatInterface onDetectModels={detect} />);
  act(() => { vi.advanceTimersByTime(3500); });
}
const modelButton = () => screen.getByRole('button', { name: 'Seleccionar modelo' });
const menu = () => screen.getByRole('menu', { name: 'Modelo' });
async function settle(ms = 600) { await act(async () => { vi.advanceTimersByTime(ms); }); }

describe('Agregar un modelo propio', () => {
  it('sin modelos, el menú pide agregar uno propio en lugar de mostrar opciones fijas', () => {
    mount();
    fireEvent.click(modelButton());
    expect(menu()).toHaveTextContent('Conecta tu propio modelo');
    expect(menu()).toHaveTextContent('Agregar modelo propio');
    expect(menu()).not.toHaveTextContent('Gemini');
    expect(modelButton()).toHaveTextContent('Add provider');
    expect(modelButton()).toHaveClass('empty');
  });

  it('detecta el proveedor, lista sus modelos, pide un nombre y deja el modelo listo para usar', async () => {
    detect.mockResolvedValue({ provider: 'openai', providerLabel: 'OpenAI', models: [{ id: 'gpt-a', label: 'gpt-a' }, { id: 'gpt-b', label: 'gpt-b' }] });
    mount();
    fireEvent.click(modelButton());
    fireEvent.click(within(menu()).getByRole('menuitem', { name: /Agregar modelo propio/ }));
    expect(document.getElementById('mmw')).not.toHaveClass('open');

    const dialog = screen.getByRole('dialog', { name: 'Agregar modelo propio' });
    expect(within(dialog).getByRole('button', { name: 'Guardar y usar' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('API key'), { target: { value: 'sk-proj-abcdefghijklmnop' } });
    expect(within(dialog).getByText('Detectando proveedor…')).toBeInTheDocument();
    await settle();
    await settle(100); // la conexión animada termina y pasa a la elección de modelo

    expect(detect).toHaveBeenCalledWith('sk-proj-abcdefghijklmnop');
    expect(within(dialog).getByText('OpenAI', { selector: 'b' })).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox')).toBeInTheDocument();
    expect(within(dialog).queryByRole('listbox')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Guardar y usar' })).toBeDisabled();

    fireEvent.click(within(dialog).getByRole('combobox'));
    expect(within(dialog).getByRole('searchbox', { name: 'Buscar modelo' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('option', { name: /gpt-b/ }));
    const name = within(dialog).getByLabelText('Nombre del modelo');
    expect(name).toHaveValue('gpt-b');
    fireEvent.change(name, { target: { value: 'Mi GPT' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar y usar' }));

    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(modelStore.selected()).toMatchObject({ name: 'Mi GPT', provider: 'openai', modelId: 'gpt-b' });
    expect(modelButton()).toHaveTextContent('Mi GPT');
    expect(modelButton()).toHaveTextContent('OpenAI');
    expect(modelButton()).not.toHaveClass('empty');
    expect(modelButton()).not.toHaveTextContent('Add provider');
    fireEvent.click(modelButton());
    expect(within(menu()).getByRole('menuitemradio', { name: /Mi GPT/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('muestra el error cuando la clave no se reconoce y no deja guardar', async () => {
    detect.mockRejectedValue(new Error('No reconocimos esta API key en ninguno de los proveedores compatibles.'));
    mount();
    act(() => modelStore.openAdd());
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('API key'), { target: { value: 'clave-invalida-123456' } });
    await settle();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('No reconocimos esta API key');
    expect(within(dialog).queryByRole('listbox')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Guardar y usar' })).toBeDisabled();
  });

  it('solo consulta la última clave escrita y no la anterior', async () => {
    detect.mockResolvedValue({ provider: 'groq', providerLabel: 'Groq', models: [{ id: 'llama', label: 'llama' }] });
    mount();
    act(() => modelStore.openAdd());
    const input = within(screen.getByRole('dialog')).getByLabelText('API key');
    fireEvent.change(input, { target: { value: 'gsk_primeraclave1234' } });
    await settle(200);
    fireEvent.change(input, { target: { value: 'gsk_segundaclave5678' } });
    await settle();
    expect(detect).toHaveBeenCalledTimes(1);
    expect(detect).toHaveBeenCalledWith('gsk_segundaclave5678');
  });

  it('impide repetir el nombre de un modelo existente', async () => {
    await modelStore.add({ name: 'Mi GPT', provider: 'openai', modelId: 'gpt-a', apiKey: 'sk-proj-abcdefghijk' });
    detect.mockResolvedValue({ provider: 'groq', providerLabel: 'Groq', models: [{ id: 'llama', label: 'llama' }] });
    mount();
    act(() => modelStore.openAdd());
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('API key'), { target: { value: 'gsk_abcdefghijklmnop' } });
    await settle();
    await settle(100);
    fireEvent.click(within(dialog).getByRole('combobox'));
    fireEvent.click(within(dialog).getByRole('option', { name: /llama/ }));
    fireEvent.change(within(dialog).getByLabelText('Nombre del modelo'), { target: { value: 'mi gpt' } });
    expect(within(dialog).getByText('Ya tienes un modelo con ese nombre.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Guardar y usar' })).toBeDisabled();
  });

  it('cancelar descarta la clave escrita y la siguiente apertura empieza limpia', async () => {
    mount();
    act(() => modelStore.openAdd());
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('API key'), { target: { value: 'sk-proj-abcdefghijklmnop' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => modelStore.openAdd());
    expect(within(screen.getByRole('dialog')).getByLabelText('API key')).toHaveValue('');
  });

  it('el menú lista los modelos guardados, permite cambiar de modelo y elimina con confirmación', async () => {
    await modelStore.add({ name: 'Primero', provider: 'openai', modelId: 'a', apiKey: 'sk-proj-abcdefghijk' });
    await modelStore.add({ name: 'Segundo', provider: 'anthropic', modelId: 'b', apiKey: 'sk-ant-abcdefghijk' });
    mount();
    expect(modelButton()).toHaveTextContent('Segundo');
    fireEvent.click(modelButton());
    fireEvent.click(within(menu()).getByRole('menuitemradio', { name: /Primero/ }));
    await settle();
    expect(modelStore.selected()?.name).toBe('Primero');
    expect(document.getElementById('mmw')).not.toHaveClass('open');
    fireEvent.click(modelButton());
    fireEvent.click(within(menu()).getByRole('button', { name: 'Eliminar Segundo' }));
    expect(modelStore.getSnapshot().models).toHaveLength(2);
    fireEvent.click(within(menu()).getByRole('button', { name: 'Confirmar: eliminar Segundo' }));
    await settle();
    expect(modelStore.getSnapshot().models.map(model => model.name)).toEqual(['Primero']);
  });

  it('trata el nombre del modelo como texto, nunca como HTML', async () => {
    await modelStore.add({ name: '<img src=x onerror=alert(1)>', provider: 'openai', modelId: 'a', apiKey: 'sk-proj-abcdefghijk' });
    mount();
    fireEvent.click(modelButton());
    expect(menu().querySelector('img')).toBeNull();
    expect(menu()).toHaveTextContent('<img src=x onerror=alert(1)>');
  });
});
