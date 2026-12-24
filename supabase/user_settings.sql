-- =====================================================================
-- Abstract — ajustes de usuario (panel Settings)
--
-- Dónde ejecutarlo:
--   Supabase Dashboard → SQL Editor → New query → pegar todo → Run
--
-- Crea public.user_settings: una fila por usuario con sus ajustes en JSON
-- (tema, fuente, tamaño de texto, saludos, Enter para enviar, failover, notificaciones,
-- seasonal touches, idioma).
-- Es idempotente: se puede volver a ejecutar sin romper nada.
-- La app funciona sin esta tabla (guarda en el dispositivo); con ella,
-- los ajustes se sincronizan entre dispositivos.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_settings (
  owner_id   uuid PRIMARY KEY
             REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  settings   jsonb NOT NULL DEFAULT '{}'::jsonb
             CHECK (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Permisos mínimos: el servidor (service_role) lee y escribe; el cliente solo lo suyo.
REVOKE ALL ON public.user_settings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_settings TO authenticated;
GRANT ALL ON public.user_settings TO service_role;

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_settings_select ON public.user_settings;
CREATE POLICY user_settings_select ON public.user_settings
  FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_settings_insert ON public.user_settings;
CREATE POLICY user_settings_insert ON public.user_settings
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_settings_update ON public.user_settings;
CREATE POLICY user_settings_update ON public.user_settings
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

-- Seasonal touches activado por defecto (filas nuevas y existentes; respeta a quien ya eligió)
ALTER TABLE public.user_settings
  ALTER COLUMN settings SET DEFAULT '{"seasonalTouches": true}'::jsonb;
UPDATE public.user_settings
  SET settings = '{"seasonalTouches": true}'::jsonb || settings
  WHERE NOT settings ? 'seasonalTouches';

-- Idioma de la interfaz: se guarda en settings->>'language'
ALTER TABLE public.user_settings DROP CONSTRAINT IF EXISTS user_settings_language_check;
ALTER TABLE public.user_settings ADD CONSTRAINT user_settings_language_check
  CHECK (NOT settings ? 'language' OR settings->>'language' IN ('auto', 'es', 'en', 'pt', 'fr', 'it', 'de'));

-- updated_at automático
CREATE OR REPLACE FUNCTION public.touch_user_settings()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  new.updated_at = now();
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS touch_user_settings ON public.user_settings;
CREATE TRIGGER touch_user_settings
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_user_settings();

COMMIT;

-- Refrescar el caché de esquema de la API (PostgREST)
NOTIFY pgrst, 'reload schema';
