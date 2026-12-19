REVOKE ALL ON public.profiles,public.workspaces,public.conversations,public.messages,public.migration_identities FROM anon;
REVOKE ALL ON public.migration_identities FROM authenticated;
REVOKE INSERT,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.profiles FROM authenticated;
REVOKE TRUNCATE,REFERENCES,TRIGGER ON public.workspaces,public.conversations,public.messages FROM authenticated;