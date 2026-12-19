import { afterEach, describe, expect, it, vi } from 'vitest';
import { decryptModelKey, encryptModelKey } from '@/lib/model-credentials.server';
afterEach(()=>vi.unstubAllEnvs());
describe('Encrypted Cloud credentials',()=>{
  it('round trips only for the original owner and model',async()=>{
    vi.stubEnv('MODEL_CREDENTIAL_SECRET','test-only-secret-not-a-live-credential');
    const ciphertext=await encryptModelKey('test-only-provider-key','owner','model');
    expect(ciphertext).not.toContain('test-only-provider-key');
    expect(await decryptModelKey(ciphertext,'owner','model')).toBe('test-only-provider-key');
    await expect(decryptModelKey(ciphertext,'other','model')).rejects.toThrow('No se pudo abrir');
    await expect(decryptModelKey(ciphertext,'owner','other')).rejects.toThrow('No se pudo abrir');
  });
  it('fails closed when encryption is not configured',async()=>{
    vi.stubEnv('MODEL_CREDENTIAL_SECRET','');
    await expect(encryptModelKey('test-only-key','owner','model')).rejects.toThrow('almacenamiento seguro');
  });
});
