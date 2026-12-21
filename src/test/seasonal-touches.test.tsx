import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { deposit } from '@/components/seasonal-touches';
import { DEFAULT_SETTINGS } from '@/lib/settings';
import { settingsStore } from '@/lib/settings-store';

beforeEach(() => { localStorage.clear(); settingsStore.reset(); });
afterEach(() => { cleanup(); settingsStore.reset(); });

describe('Seasonal touches', () => {
  it('viene activado y al apagarlo quita la escarcha y la nieve', () => {
    expect(DEFAULT_SETTINGS.seasonalTouches).toBe(true);
    const { container } = render(<ChatInterface />);
    expect(container.querySelector('.composer canvas.frost')).not.toBeNull();
    expect(container.querySelector('.ring canvas.snowfall')).not.toBeNull();
    act(() => settingsStore.update({ seasonalTouches: false }));
    expect(container.querySelector('.frost, .snowfall')).toBeNull();
  });
  it('cada copo engorda el montón sin pasar del máximo', () => {
    const pile = Array<number>(9).fill(1), limit = Array<number>(9).fill(3);
    deposit(pile, 4, 1, limit);
    expect([pile[4], pile[3], pile[0]]).toEqual([2, 1.75, 1]);
    deposit(pile, 4, 10, limit);
    expect(Math.max(...pile)).toBe(3);
  });
});
