-- =====================================================================
-- Abstract — plugins (Google Calendar)
--
-- Dónde ejecutarlo:
--   Supabase Dashboard → SQL Editor → New query → pegar todo → Run
--
--   public.user_connections      qué plugins conectó cada usuario, su token
--                                cifrado y los permisos que concedió
--   public.calendar_card_actions si cada tarjeta de evento se confirmó o canceló
--
-- Activar o desactivar un plugin en los chats se guarda en user_settings
-- (supabase/user_settings.sql).
-- Solo el servidor (service_role) puede leer o escribir estas tablas.
-- Es idempotente: se puede volver a ejecutar sin perder datos.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_connections (
  owner_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  provider   text NOT NULL,
  secret     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, provider)
);
ALTER TABLE public.user_connections ADD COLUMN IF NOT EXISTS scopes text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.user_connections ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.calendar_card_actions (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  card_key   text NOT NULL,
  owner_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  status     text NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
  action     jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, card_key)
);

REVOKE ALL ON public.user_connections, public.calendar_card_actions FROM anon, authenticated;
GRANT ALL ON public.user_connections, public.calendar_card_actions TO service_role;
ALTER TABLE public.user_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_card_actions ENABLE ROW LEVEL SECURITY;

COMMIT;

NOTIFY pgrst, 'reload schema';
