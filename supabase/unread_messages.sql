-- =====================================================================
-- Abstract — mensajes leídos y no leídos
--
-- Dónde ejecutarlo:
--   Supabase Dashboard → SQL Editor → New query → pegar todo → Run
--
--   public.conversations.unread  true cuando hay una respuesta de la IA sin leer
--
-- Un trigger lo activa al guardar (o ampliar) una respuesta y la app lo apaga
-- cuando abres el chat. Los chats que ya existen quedan como leídos.
-- Es idempotente: se puede volver a ejecutar sin perder datos.
-- =====================================================================

BEGIN;

ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS unread boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.mark_conversation_unread()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.conversations SET unread = true
   WHERE id = NEW.conversation_id AND owner_id = NEW.owner_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_conversation_unread() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS messages_mark_unread ON public.messages;
CREATE TRIGGER messages_mark_unread
  AFTER INSERT OR UPDATE OF content ON public.messages
  FOR EACH ROW WHEN (NEW.role = 'assistant')
  EXECUTE FUNCTION public.mark_conversation_unread();

COMMIT;

NOTIFY pgrst, 'reload schema';
