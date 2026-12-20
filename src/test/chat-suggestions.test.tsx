import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { normalizeSuggestions, parseSuggestions, suggestionsPrompt } from '@/lib/chat-suggestions';

describe('chat suggestions parsing', () => {
  it('reads the JSON object the model was asked for', () => {
    const found = parseSuggestions('{"suggestions":[{"title":"Agregar modo oscuro","prompt":"Agrega un modo oscuro con un interruptor en ajustes."},{"title":"Añadir pruebas","prompt":"Escribe pruebas para esta función."}]}');
    expect(found).toEqual([
      { title: 'Agregar modo oscuro', prompt: 'Agrega un modo oscuro con un interruptor en ajustes.' },
      { title: 'Añadir pruebas', prompt: 'Escribe pruebas para esta función.' },
    ]);
  });

  it('tolerates code fences, surrounding text and a bare array', () => {
    expect(parseSuggestions('Claro:\n```json\n{"suggestions":[{"title":"A","prompt":"Haz A"}]}\n```\nListo.')).toEqual([{ title: 'A', prompt: 'Haz A' }]);
    expect(parseSuggestions('[{"title":"B","prompt":"Haz B"}]')).toEqual([{ title: 'B', prompt: 'Haz B' }]);
  });

  it('returns nothing for text that is not usable', () => {
    expect(parseSuggestions('Lo siento, no puedo.')).toEqual([]);
    expect(parseSuggestions('{"suggestions":"nope"}')).toEqual([]);
    expect(parseSuggestions('{ roto')).toEqual([]);
  });

  it('drops empty and repeated items, trims, caps lengths and keeps at most four', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ title: `Paso ${index}`, prompt: `Haz ${index}` }));
    expect(normalizeSuggestions(many)).toHaveLength(4);
    expect(normalizeSuggestions([{ title: ' Uno ', prompt: ' Hazlo ' }, { title: 'uno', prompt: 'otra vez' }, { title: '', prompt: 'x' }, { title: 'x', prompt: '' }, 5, null])).toEqual([{ title: 'Uno', prompt: 'Hazlo' }]);
    const [long] = normalizeSuggestions([{ title: 't'.repeat(100), prompt: 'p'.repeat(2000) }]);
    expect(long?.title).toHaveLength(60);
    expect(long?.prompt).toHaveLength(1000);
    expect(normalizeSuggestions('nada')).toEqual([]);
  });

  it('builds the prompt from the end of the conversation', () => {
    const turns = Array.from({ length: 10 }, (_, index) => ({ role: index % 2 ? 'assistant' : 'user', content: `mensaje ${index}` }));
    const prompt = suggestionsPrompt(turns);
    expect(prompt).toContain('mensaje 9');
    expect(prompt).toContain('mensaje 4');
    expect(prompt).not.toContain('mensaje 3');
    expect(prompt).toContain('Usuario: mensaje 8');
    expect(prompt).toContain('Asistente: mensaje 9');
  });
});

describe('suggestion chips', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

  const suggestions = [
    { title: 'Agregar modo oscuro', prompt: 'Agrega un modo oscuro con un interruptor en ajustes y guarda la preferencia.' },
    { title: 'Escribir pruebas', prompt: 'Escribe pruebas unitarias para lo que acabamos de hacer.' },
  ];

  it('shows only the real suggestions, with the short title', () => {
    render(<ChatInterface activeId="chat-1" messages={[{ id: 'm1', role: 'assistant', content: 'Listo' }]} suggestions={suggestions} />);
    act(() => { vi.advanceTimersByTime(3500); });
    const chips = [...document.querySelectorAll('#chips .chip')].map(chip => chip.textContent);
    expect(chips).toEqual(['Agregar modo oscuro', 'Escribir pruebas']);
    expect(screen.queryByText('Pensar un problema')).toBeNull();
  });

  it('shows no chips when there are no suggestions', () => {
    render(<ChatInterface activeId="chat-1" messages={[{ id: 'm1', role: 'assistant', content: 'Listo' }]} />);
    act(() => { vi.advanceTimersByTime(3500); });
    expect(document.querySelectorAll('#chips .chip')).toHaveLength(0);
  });

  it('sends the long prompt right away on click and leaves the draft alone', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    render(<ChatInterface activeId="chat-1" messages={[{ id: 'm1', role: 'assistant', content: 'Listo' }]} suggestions={suggestions} onSend={send} />);
    act(() => { vi.advanceTimersByTime(3500); });
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'sigo escribiendo' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Agregar modo oscuro' })); });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(suggestions[0]!.prompt);
    expect(screen.getByLabelText('Mensaje')).toHaveValue('sigo escribiendo');
  });

  it('does not send a suggestion while a reply is pending', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    render(<ChatInterface activeId="chat-1" pending messages={[{ id: 'm1', role: 'assistant', content: 'Listo' }]} suggestions={suggestions} onSend={send} />);
    act(() => { vi.advanceTimersByTime(3500); });
    const chip = screen.getByRole('button', { name: 'Escribir pruebas' });
    expect(chip).toBeDisabled();
    await act(async () => { fireEvent.click(chip); });
    expect(send).not.toHaveBeenCalled();
  });
});
