import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { HOME_SUGGESTIONS, pickSuggestions } from '@/lib/home-suggestions';

describe('sugerencias de inicio', () => {
  it('elige tres distintas al azar', () => {
    expect(new Set(pickSuggestions(3, () => 0).map(item => item.title)).size).toBe(3);
    expect(pickSuggestions(3, () => 0)).not.toEqual(pickSuggestions(3, () => 0.99));
  });
  it('muestra el título y envía el prompt', () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<ChatInterface onSend={onSend} />);
    const shown = HOME_SUGGESTIONS.filter(item => screen.queryByRole('button', { name: item.title }));
    expect(shown).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: shown[0]!.title }));
    expect(onSend).toHaveBeenCalledWith(shown[0]!.prompt);
  });
});
