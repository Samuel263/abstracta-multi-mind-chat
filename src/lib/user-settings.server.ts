import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { parseSettings, type Settings } from './settings';

// `user_settings` se crea con supabase/user_settings.sql; los tipos generados no la incluyen, por eso el cliente es genérico.
const table = () => (supabaseAdmin as unknown as SupabaseClient).from('user_settings');
/** PostgREST / Postgres: la tabla todavía no existe (SQL sin ejecutar). */
const missing = (code?: string) => code === 'PGRST205' || code === '42P01';

export async function readUserSettings(owner: string): Promise<{ available: boolean; settings: Settings | null }> {
  const result = await table().select('settings').eq('owner_id', owner).maybeSingle();
  if (result.error) {
    if (missing(result.error.code)) return { available: false, settings: null };
    throw new Error('No se pudieron cargar tus ajustes.');
  }
  return { available: true, settings: result.data ? parseSettings(result.data.settings) : null };
}

export async function writeUserSettings(owner: string, settings: Settings): Promise<{ available: boolean }> {
  const result = await table().upsert({ owner_id: owner, settings }, { onConflict: 'owner_id' });
  if (result.error) {
    if (missing(result.error.code)) return { available: false };
    throw new Error('No se pudieron guardar tus ajustes.');
  }
  return { available: true };
}
