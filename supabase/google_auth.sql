-- =====================================================================
-- Abstract — login con Google: nombre del perfil
--
-- Dónde ejecutarlo:
--   Supabase Dashboard → SQL Editor → New query → pegar todo → Run
--
-- Qué hace: al registrarse con Google el perfil toma el nombre de la
-- cuenta de Google (full_name / name) en vez de quedar como 'Usuario',
-- y completa los perfiles que ya habían quedado así.
-- La foto la toma la app directamente de la cuenta de Google.
-- Es idempotente: se puede volver a ejecutar sin romper nada.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.create_personal_account()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    new.id,
    coalesce(
      nullif(left(trim(new.raw_user_meta_data->>'display_name'), 80), ''),
      nullif(left(trim(new.raw_user_meta_data->>'full_name'), 80), ''),
      nullif(left(trim(new.raw_user_meta_data->>'name'), 80), ''),
      'Usuario'
    )
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workspaces (owner_id, name)
  VALUES (new.id, 'Mi workspace')
  ON CONFLICT (owner_id) DO NOTHING;

  RETURN new;
END;
$$;
REVOKE ALL ON FUNCTION public.create_personal_account() FROM PUBLIC, anon, authenticated;

UPDATE public.profiles p
   SET display_name = left(trim(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name')), 80)
  FROM auth.users u
 WHERE u.id = p.id
   AND p.display_name = 'Usuario'
   AND nullif(trim(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name')), '') IS NOT NULL;
