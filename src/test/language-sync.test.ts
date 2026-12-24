import { expect, it, vi } from 'vitest';
import { settingsStore } from '@/lib/settings-store';
import { parseSettings } from '@/lib/settings';

it('guarda el idioma elegido en la cuenta y lo recupera', async () => {
  let row: unknown = {};
  const save = vi.fn(async (settings: unknown) => { row = settings; return { available: true }; });
  const cloud = { load: async () => ({ available: true, settings: row }), save };
  await settingsStore.connect(cloud);
  settingsStore.update({ language: 'fr' });
  await settingsStore.saveNow();
  expect(parseSettings(row).language).toBe('fr');
  settingsStore.disconnect();
  settingsStore.update({ language: 'auto' });
  await settingsStore.connect(cloud);
  expect(settingsStore.get().language).toBe('fr');
  settingsStore.reset();
});
