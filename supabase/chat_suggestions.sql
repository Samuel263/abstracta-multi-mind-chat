-- =====================================================================
-- Abstract — sugerencias del chat (chips sobre el cuadro de mensaje)
--
-- Dónde ejecutarlo:
--   Supabase Dashboard → SQL Editor → New query → pegar todo → Run
--
-- Crea public.chat_suggestions: una fila por chat con las sugerencias que la
-- IA generó después del último mensaje, como JSON:
--   [{"title": "Agregar modo oscuro", "prompt": "Agrega un modo oscuro ..."}, ...]
--   · title  = texto corto que se ve en el chip
--   · prompt = instrucción detallada que se envía a la IA al hacer clic
-- Cada respuesta nueva reemplaza la fila; al refrescar la página se leen de
-- aquí y NO se vuelven a generar. Al borrar un chat se borran con él.
--
-- Es idempotente: se puede volver a ejecutar sin romper nada.
-- La app funciona sin esta tabla (simplemente no muestra sugerencias).
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.chat_suggestions (
  conversation_id uuid PRIMARY KEY,
  owner_id        uuid NOT NULL,
  suggestions     jsonb NOT NULL DEFAULT '[]'::jsonb
                  CHECK (jsonb_typeof(suggestions) = 'array'
                         AND jsonb_array_length(suggestions) <= 6),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (conversation_id, owner_id)
    REFERENCES public.conversations (id, owner_id)
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS chat_suggestions_owner_idx
  ON public.chat_suggestions (owner_id);

-- Permisos mínimos: el cliente solo ve y escribe lo suyo; el servidor puede todo.
REVOKE ALL ON public.chat_suggestions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.chat_suggestions TO authenticated;
GRANT ALL ON public.chat_suggestions TO service_role;

ALTER TABLE public.chat_suggestions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chat_suggestions_select ON public.chat_suggestions;
CREATE POLICY chat_suggestions_select ON public.chat_suggestions
  FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS chat_suggestions_insert ON public.chat_suggestions;
CREATE POLICY chat_suggestions_insert ON public.chat_suggestions
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS chat_suggestions_update ON public.chat_suggestions;
CREATE POLICY chat_suggestions_update ON public.chat_suggestions
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

COMMIT;

-- Si PostgREST no ve la tabla de inmediato, refresca su caché de esquema:
NOTIFY pgrst, 'reload schema';
