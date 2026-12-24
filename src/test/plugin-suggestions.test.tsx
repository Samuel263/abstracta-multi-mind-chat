import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { mentionsMail } from '@/lib/gmail';
import { mentionsDocs, mentionsDrive } from '@/lib/google-files';
import { mentionsSheets, parseSheetAction, linkedSheet } from '@/lib/google-sheets';
import { mentionsSlides, parseSlideAction, linkedPresentationId, slideRequests } from '@/lib/google-slides';
import { PLUGIN_SUGGESTIONS, pickPluginSuggestions } from '@/lib/plugin-suggestions';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const all = Object.values(PLUGIN_SUGGESTIONS).flat();

describe('sugerencias de plugins', () => {
  it('hay 6 por plugin y cada una activa la lectura de su fuente', () => {
    for (const items of Object.values(PLUGIN_SUGGESTIONS)) expect(items).toHaveLength(6);
    for (const item of PLUGIN_SUGGESTIONS.gmail) expect(mentionsMail([item.prompt])).toBe(true);
    for (const item of PLUGIN_SUGGESTIONS['google-drive']) expect(mentionsDrive([item.prompt])).toBe(true);
    for (const item of PLUGIN_SUGGESTIONS['google-docs']) expect(mentionsDocs([item.prompt])).toBe(true);
  });
  it('Sheets reconoce sus sugerencias, enlaces y acciones', () => {
    for (const item of PLUGIN_SUGGESTIONS['google-sheets']) expect(mentionsSheets([item.prompt])).toBe(true);
    const id = 'a'.repeat(30);
    expect(linkedSheet(`https://docs.google.com/spreadsheets/d/${id}/edit#gid=42`)).toEqual({ id, gid: 42 });
    expect(parseSheetAction('{"action":"create","title":"T","rows":[["a",1]]}')).not.toBeNull();
    expect(parseSheetAction('{"action":"create","title":"T","rows":[]}')).toBeNull();
  });
  it('Slides reconoce sus sugerencias, enlaces y acciones', () => {
    for (const item of PLUGIN_SUGGESTIONS['google-slides']) expect(mentionsSlides([item.prompt])).toBe(true);
    const id = 'a'.repeat(30);
    expect(linkedPresentationId(`https://docs.google.com/presentation/d/${id}/edit`)).toBe(id);
    expect(parseSlideAction('{"action":"create","title":"T","slides":[{"title":"a","bullets":["b"]}]}')).not.toBeNull();
    expect(parseSlideAction('{"action":"create","title":"T","slides":[]}')).toBeNull();
    expect(slideRequests([{ title: 'a' }], 'x')).toHaveLength(2);
  });
  it('solo aparecen con 3 o más, de plugins distintos', () => {
    expect(pickPluginSuggestions(['gmail', 'google-docs'])).toBeNull();
    for (const random of [() => 0, () => 0.99]) {
      const picked = pickPluginSuggestions(['google-calendar', 'gmail', 'google-drive', 'google-docs'], random)!;
      expect(new Set(picked.map(item => item.logo)).size).toBe(3);
    }
  });
  it('el inicio las muestra', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    render(<ChatInterface activePlugins={['google-calendar', 'gmail', 'google-drive']} />);
    expect(all.filter(item => screen.queryByRole('button', { name: item.title }))).toHaveLength(3);
  }, 15_000);
});
