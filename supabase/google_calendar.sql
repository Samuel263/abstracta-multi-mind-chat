-- =====================================================================
-- Abstract — plugin Google Calendar
--
-- Dónde ejecutarlo:
--   Supabase Dashboard → SQL Editor → New query → pegar todo → Run
--
-- Crea public.user_connections: el token de cada usuario, cifrado.
-- Solo el servidor (service_role) puede leerla o escribirla.
-- Es idempotente.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_connections (
  owner_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  provider   text NOT NULL,
  secret     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, provider)
);

REVOKE ALL ON public.user_connections FROM anon, authenticated;
GRANT ALL ON public.user_connections TO service_role;
ALTER TABLE public.user_connections ENABLE ROW LEVEL SECURITY;

COMMIT;

NOTIFY pgrst, 'reload schema';
