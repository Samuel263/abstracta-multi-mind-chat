import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('PWA', () => {
  it('tiene un manifiesto instalable con iconos que existen', () => {
    const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
    expect(manifest).toMatchObject({ name: 'Abstract', start_url: '/', display: 'standalone' });
    expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    for (const icon of manifest.icons) expect(existsSync(`public${icon.src}`)).toBe(true);
    expect(existsSync('public/offline.html') && existsSync('public/sw.js')).toBe(true);
  });
});
