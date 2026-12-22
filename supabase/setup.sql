-- =====================================================================
-- Abstract — setup completo para Supabase (reemplaza Lovable Cloud)
--
-- Dónde ejecutarlo:
--   Supabase Dashboard → SQL Editor → New query → pegar todo → Run
--
-- Qué crea (consolida las migraciones 0000–0003 de drizzle/):
--   · Tablas: profiles, workspaces, conversations, messages,
--             saved_models, migration_identities
--   · Seguridad: RLS por dueño + grants mínimos para anon/authenticated
--   · Auth: triggers sobre auth.users (perfil + workspace automáticos,
--           vinculación de identidades migradas tras verificar email)
--   · Modelos guardados: validación y mantenimiento de selected_model_id
--
-- Es idempotente: se puede volver a ejecutar sin romper nada.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id                uuid PRIMARY KEY,
  display_name      text NOT NULL DEFAULT 'Usuario',
  birthday          date,
  created_at        timestamptz NOT NULL DEFAULT now(),
  selected_model_id uuid
);
COMMENT ON COLUMN public.profiles.selected_model_id
  IS 'Selected private saved model; server validates ownership.';

CREATE TABLE IF NOT EXISTS public.workspaces (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   uuid NOT NULL UNIQUE
             REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  name       text NOT NULL DEFAULT 'Mi workspace',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   uuid NOT NULL
             REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  title      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, owner_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  owner_id        uuid NOT NULL
                  REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  role            text NOT NULL CHECK (role IN ('user', 'assistant')),
  content         text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (conversation_id, owner_id)
    REFERENCES public.conversations (id, owner_id)
    ON DELETE CASCADE ON UPDATE CASCADE
);

-- Guarda los pensamientos de la IA y cuánto pensó, junto a cada respuesta.
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS thinking text;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS thinking_seconds integer CHECK (thinking_seconds > 0);

CREATE TABLE IF NOT EXISTS public.saved_models (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id          uuid NOT NULL
                    REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  name              text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 40),
  provider          text NOT NULL CHECK (provider IN (
                      'openai','anthropic','google','openrouter','groq','mistral',
                      'deepseek','xai','together','fireworks','cerebras')),
  model_id          text NOT NULL CHECK (length(model_id) BETWEEN 1 AND 200),
  api_key_ciphertext text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.migration_identities (
  original_user_id uuid PRIMARY KEY,
  email            text NOT NULL,
  cloud_user_id    uuid UNIQUE,
  linked_at        timestamptz
);

-- ---------------------------------------------------------------------
-- 2. ÍNDICES
-- ---------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS conversations_owner_created_idx
  ON public.conversations (owner_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS messages_owner_conversation_created_idx
  ON public.messages (owner_id, conversation_id, created_at, id);
CREATE INDEX IF NOT EXISTS messages_conversation_owner_idx
  ON public.messages (conversation_id, owner_id);
CREATE UNIQUE INDEX IF NOT EXISTS migration_email_unique
  ON public.migration_identities (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS saved_models_owner_name_idx
  ON public.saved_models (owner_id, lower(trim(name)));
CREATE INDEX IF NOT EXISTS saved_models_owner_created_idx
  ON public.saved_models (owner_id, created_at, id);

-- ---------------------------------------------------------------------
-- 3. PERMISOS (grants mínimos)
--    Supabase concede ALL por defecto a anon/authenticated en tablas
--    nuevas de public; primero se revoca y luego se otorga lo justo.
-- ---------------------------------------------------------------------

REVOKE ALL ON public.profiles, public.workspaces, public.conversations,
              public.messages, public.saved_models, public.migration_identities
  FROM anon, authenticated;

GRANT SELECT, UPDATE                 ON public.profiles      TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspaces    TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages      TO authenticated;

-- saved_models y migration_identities: solo service_role (servidor)
GRANT ALL ON public.profiles, public.workspaces, public.conversations,
             public.messages, public.saved_models, public.migration_identities
  TO service_role;

-- ---------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY
--    saved_models y migration_identities quedan con RLS y sin políticas:
--    ningún cliente puede leerlas; solo service_role (bypass RLS).
-- ---------------------------------------------------------------------

ALTER TABLE public.profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_models        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.migration_identities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_read ON public.profiles;
CREATE POLICY profiles_read ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS profiles_update ON public.profiles;
CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS workspaces_owner ON public.workspaces;
CREATE POLICY workspaces_owner ON public.workspaces
  FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS conversations_owner ON public.conversations;
CREATE POLICY conversations_owner ON public.conversations
  FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS messages_owner ON public.messages;
CREATE POLICY messages_owner ON public.messages
  FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

-- ---------------------------------------------------------------------
-- 5. FUNCIONES Y TRIGGERS
-- ---------------------------------------------------------------------

-- 5.1 Al registrarse un usuario: crear perfil y workspace personal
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

DROP TRIGGER IF EXISTS on_auth_user_created_personal_account ON auth.users;
CREATE TRIGGER on_auth_user_created_personal_account
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_personal_account();

-- 5.2 Vincular datos migrados cuando el usuario verifica su email
CREATE OR REPLACE FUNCTION public.link_migrated_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  source_id uuid;
BEGIN
  IF new.email_confirmed_at IS NULL THEN
    RETURN new;
  END IF;

  SELECT original_user_id INTO source_id
  FROM public.migration_identities
  WHERE lower(email) = lower(new.email) AND cloud_user_id IS NULL
  FOR UPDATE;

  IF source_id IS NULL THEN
    RETURN new;
  END IF;

  IF source_id <> new.id AND EXISTS (SELECT 1 FROM public.profiles WHERE id = source_id) THEN
    UPDATE public.profiles target
       SET display_name = source.display_name, birthday = source.birthday
      FROM public.profiles source
     WHERE target.id = new.id AND source.id = source_id;

    DELETE FROM public.workspaces WHERE owner_id = new.id;
    UPDATE public.workspaces    SET owner_id = new.id WHERE owner_id = source_id;
    UPDATE public.conversations SET owner_id = new.id WHERE owner_id = source_id;
    DELETE FROM public.profiles WHERE id = source_id;
  END IF;

  UPDATE public.migration_identities
     SET cloud_user_id = new.id, linked_at = now()
   WHERE original_user_id = source_id;

  RETURN new;
END;
$$;
REVOKE ALL ON FUNCTION public.link_migrated_identity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_verified_migrated_identity ON auth.users;
CREATE TRIGGER on_verified_migrated_identity
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.link_migrated_identity();

-- 5.3 Validar que selected_model_id pertenezca al dueño del perfil
CREATE OR REPLACE FUNCTION public.validate_selected_model()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF new.selected_model_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.saved_models
     WHERE id = new.selected_model_id AND owner_id = new.id
  ) THEN
    RAISE EXCEPTION 'Invalid model selection';
  END IF;
  RETURN new;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_selected_model() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS validate_selected_model ON public.profiles;
CREATE TRIGGER validate_selected_model
  BEFORE INSERT OR UPDATE OF selected_model_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_selected_model();

-- 5.4 Mantener la selección al crear / borrar modelos guardados
CREATE OR REPLACE FUNCTION public.maintain_model_selection()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.profiles SET selected_model_id = new.id WHERE id = new.owner_id;
    RETURN new;
  ELSE
    UPDATE public.profiles
       SET selected_model_id = (
         SELECT id FROM public.saved_models
          WHERE owner_id = old.owner_id
          ORDER BY created_at, id
          LIMIT 1
       )
     WHERE id = old.owner_id AND selected_model_id = old.id;
    RETURN old;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.maintain_model_selection() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS saved_model_selection ON public.saved_models;
CREATE TRIGGER saved_model_selection
  AFTER INSERT OR DELETE ON public.saved_models
  FOR EACH ROW EXECUTE FUNCTION public.maintain_model_selection();

-- ---------------------------------------------------------------------
-- 6. BACKFILL
--    Usuarios que ya existan en auth.users de este proyecto (creados
--    antes de este script) reciben perfil y workspace.
-- ---------------------------------------------------------------------

INSERT INTO public.profiles (id, display_name)
SELECT u.id,
       coalesce(nullif(left(trim(u.raw_user_meta_data->>'display_name'), 80), ''), 'Usuario')
  FROM auth.users u
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workspaces (owner_id, name)
SELECT p.id, 'Mi workspace'
  FROM public.profiles p
ON CONFLICT (owner_id) DO NOTHING;

COMMIT;

-- Refrescar el caché de esquema de la API (PostgREST)
NOTIFY pgrst, 'reload schema';

-- ---------------------------------------------------------------------
-- 7. COMPROBACIÓN (opcional): las 6 tablas deben salir con rls_enabled = true
-- ---------------------------------------------------------------------
SELECT c.relname AS tabla, c.relrowsecurity AS rls_enabled
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relname IN ('profiles','workspaces','conversations','messages',
                     'saved_models','migration_identities')
 ORDER BY c.relname;

-- ---------------------------------------------------------------------
-- 8. OPCIONAL — importar usuarios del proyecto anterior
--    Cuando el dueño se registre en este Supabase y verifique su email,
--    el trigger on_verified_migrated_identity le transfiere sus datos.
--
-- INSERT INTO public.migration_identities (original_user_id, email)
-- VALUES ('<uuid-original>', 'persona@correo.com');
-- ---------------------------------------------------------------------
