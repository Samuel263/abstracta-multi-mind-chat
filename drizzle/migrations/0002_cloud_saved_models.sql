CREATE TABLE public.saved_models (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE, name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 40), provider text NOT NULL CHECK(provider IN ('openai','anthropic','google','openrouter','groq','mistral','deepseek','xai','together','fireworks','cerebras')), model_id text NOT NULL CHECK(length(model_id) BETWEEN 1 AND 200), api_key_ciphertext text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.saved_models TO service_role;
REVOKE ALL ON public.saved_models FROM anon,authenticated;
ALTER TABLE public.saved_models ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX saved_models_owner_name_idx ON public.saved_models(owner_id,lower(trim(name)));
CREATE INDEX saved_models_owner_created_idx ON public.saved_models(owner_id,created_at,id);
ALTER TABLE public.profiles ADD COLUMN selected_model_id uuid;
COMMENT ON COLUMN public.profiles.selected_model_id IS 'Selected private saved model; server validates ownership.';