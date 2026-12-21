import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { DEFAULT_SETTINGS } from '@/lib/settings';
import { settingsStore } from '@/lib/settings-store';

beforeEach(() => { localStorage.clear(); settingsStore.reset(); });
afterEach(() => { cleanup(); settingsStore.reset(); });

describe('Seasonal touches', () => {
  it('viene activado y al apagarlo quita la escarcha y la nieve', () => {
    expect(DEFAULT_SETTINGS.seasonalTouches).toBe(true);
    const { container } = render(<ChatInterface />);
    expect(container.querySelector('.composer .frost')).not.toBeNull();
    expect(container.querySelector('.ring .snowcap')).not.toBeNull();
    act(() => settingsStore.update({ seasonalTouches: false }));
    expect(container.querySelector('.frost, .snowcap')).toBeNull();
  });
});
