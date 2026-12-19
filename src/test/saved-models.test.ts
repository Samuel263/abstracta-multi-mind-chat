import { beforeEach, describe, expect, it, vi } from 'vitest';
const { single, eq, select } = vi.hoisted(()=>({single:vi.fn(),eq:vi.fn(),select:vi.fn()}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{from:()=>({select})}}));
vi.mock('@/lib/model-credentials.server',()=>({decryptModelKey:vi.fn().mockResolvedValue('test-only-key')}));
import { resolveSavedModel, selectSavedModel } from '@/lib/saved-models.server';
beforeEach(()=>{vi.clearAllMocks(); const query={eq,single};eq.mockReturnValue(query);select.mockReturnValue(query);});
describe('Saved-model authorization',()=>{
  it('resolves only the authenticated owner model and keeps credential on the server',async()=>{
    single.mockResolvedValue({data:{id:'model',provider:'openai',model_id:'gpt-test',api_key_ciphertext:'opaque'},error:null});
    expect(await resolveSavedModel('signed-in-user','model')).toEqual({provider:'openai',modelId:'gpt-test',apiKey:'test-only-key'});
    expect(eq).toHaveBeenCalledWith('id','model'); expect(eq).toHaveBeenCalledWith('owner_id','signed-in-user');
  });
  it('refuses a missing or foreign model before decrypting credentials',async()=>{
    single.mockResolvedValue({data:null,error:{message:'no row'}});
    await expect(resolveSavedModel('other-user','model')).rejects.toThrow('No tienes acceso');
    expect(eq).toHaveBeenCalledWith('owner_id','other-user');
  });
  it('refuses selecting a model belonging to someone else',async()=>{
    single.mockResolvedValue({data:null,error:{message:'no row'}});
    await expect(selectSavedModel('other-user','model')).rejects.toThrow('No tienes acceso');
    expect(eq).toHaveBeenCalledWith('owner_id','other-user');
  });
});
