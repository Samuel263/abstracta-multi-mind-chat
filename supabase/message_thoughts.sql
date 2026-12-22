-- Guarda los pensamientos de la IA y cuánto pensó, junto a cada respuesta.
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS thinking text;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS thinking_seconds integer CHECK (thinking_seconds > 0);
