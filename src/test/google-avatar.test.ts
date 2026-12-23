import { describe, expect, it, vi } from 'vitest';
import { loadProfile } from '@/lib/avatar';

let metadata: Record<string, unknown> = {};
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: 'u1', email: 'a@b.cl', user_metadata: metadata } }, error: null }) },
  storage: { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://files/${path}` } }) }) },
} }));

const google = 'https://lh3.googleusercontent.com/a/foto=s96-c';

describe('foto de perfil', () => {
  it('hereda la de Google, salvo que haya una subida o se haya quitado', async () => {
    metadata = { avatar_url: google };
    expect((await loadProfile()).avatarUrl).toBe(google);
    metadata = { avatar_url: google, abstract_avatar: 'u1/1.jpg' };
    expect((await loadProfile()).avatarUrl).toBe('https://files/u1/1.jpg');
    metadata = { avatar_url: google, abstract_avatar: '' };
    expect((await loadProfile()).avatarUrl).toBeNull();
  });
  it('ignora imágenes de otros dominios', async () => {
    metadata = { avatar_url: 'https://evil.example/x.png' };
    expect((await loadProfile()).avatarUrl).toBeNull();
  });
});
