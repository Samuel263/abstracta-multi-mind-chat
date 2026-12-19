import { useEffect, useState, type FormEvent } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { supabase } from '@/integrations/supabase/client';
import { loadAccount, loadChats, loadMessages, saveBirthday } from '@/lib/account.functions';
import { detectModelProvider, sendModelMessage } from '@/lib/models.functions';
import { loadSavedModels, saveCloudModel, selectCloudModel, deleteCloudModel, importBrowserModels } from '@/lib/saved-models.functions';
import { modelStore } from '@/lib/model-store';
import { birthdaySchema, needsBirthday } from '@/lib/chat-rules';
import { ChatInterface } from './chat-interface';

export function AccountChat() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const accountFn = useServerFn(loadAccount), chatsFn = useServerFn(loadChats), messagesFn = useServerFn(loadMessages);
  const birthdayFn = useServerFn(saveBirthday), sendFn = useServerFn(sendModelMessage), detectFn = useServerFn(detectModelProvider);
  const loadModelsFn = useServerFn(loadSavedModels), saveModelFn = useServerFn(saveCloudModel), selectModelFn = useServerFn(selectCloudModel), deleteModelFn = useServerFn(deleteCloudModel), importModelsFn = useServerFn(importBrowserModels);
  const [active, setActive] = useState<string | null>(null);
  const [validation, setValidation] = useState('');
  const account = useQuery({ queryKey: ['account'], queryFn: () => accountFn(), retry: false });
  const ready = !!account.data && !needsBirthday(account.data.profile.birthday);
  const chats = useInfiniteQuery({ queryKey: ['chats'], queryFn: ({ pageParam }) => chatsFn({ data: { offset: pageParam } }), initialPageParam: 0, getNextPageParam: (last, all) => last.length === 30 ? all.flat().length : undefined, enabled: ready });
  const messages = useInfiniteQuery({ queryKey: ['messages', active], queryFn: ({ pageParam }) => messagesFn({ data: { id: active!, offset: pageParam } }), initialPageParam: 0, getNextPageParam: (last, all) => last.length === 100 ? all.flat().length : undefined, enabled: ready && !!active });
  const birthday = useMutation({ mutationFn: (value: string) => birthdayFn({ data: value }), onSuccess: async () => { await cache.invalidateQueries({ queryKey: ['account'] }); } });
  const userId = account.data?.userId;
  useEffect(() => {
    if (!userId) return;
    void modelStore.connect(userId, {
      load: () => loadModelsFn(),
      save: data => saveModelFn({ data }),
      select: id => selectModelFn({ data: { id } }),
      remove: id => deleteModelFn({ data: { id } }),
      importLegacy: (models, selectedId) => importModelsFn({ data: { models, selectedId } }),
    });
    return () => modelStore.setOwner(null);
  }, [userId, loadModelsFn, saveModelFn, selectModelFn, deleteModelFn, importModelsFn]);
  const send = useMutation({ mutationFn: (text: string) => {
    const model = modelStore.selected();
    if (!model) { modelStore.openAdd(); return Promise.reject(new Error('Agrega un modelo con tu API key para empezar a conversar.')); }
    return sendFn({ data: { conversationId: active, text, modelId: model.id } });
  }, onSuccess: async result => { setActive(result.conversationId); await Promise.all([cache.invalidateQueries({ queryKey: ['chats'] }), cache.invalidateQueries({ queryKey: ['messages', result.conversationId] })]); } });
  async function signOut() {
    await cache.cancelQueries(); cache.clear();
    const { error } = await supabase.auth.signOut();
    if (error) { setValidation('No se pudo cerrar sesión. Inténtalo nuevamente.'); return; }
    modelStore.setOwner(null);
    await navigate({ to: '/auth', replace: true });
  }
  function submitBirthday(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = birthdaySchema.safeParse(String(new FormData(event.currentTarget).get('birthday')));
    if (!parsed.success) { setValidation(parsed.error.issues[0]?.message ?? 'Revisa la fecha.'); return; }
    setValidation(''); birthday.mutate(parsed.data);
  }
  if (account.isPending) return <main className="auth-page"><p role="status">Preparando tu workspace…</p></main>;
  if (account.error || !account.data) return <main className="auth-page"><section className="auth-card"><h1>Tu espacio está casi listo</h1><p role="alert">{account.error?.message ?? 'No se pudo cargar tu cuenta.'}</p><button className="auth-primary" onClick={() => void account.refetch()}>Volver a intentar</button><button className="auth-text-button" onClick={() => void signOut()}>Cerrar sesión</button></section></main>;
  if (!ready) return <main className="auth-page"><section className="auth-card"><div className="auth-eyebrow">UN ÚLTIMO PASO</div><h1>Hola, {account.data.profile.display_name}</h1><p>¿Cuándo es tu cumpleaños? Lo guardaremos en tu perfil privado y no volveremos a preguntártelo.</p><form onSubmit={submitBirthday}><label>Tu cumpleaños<input name="birthday" type="date" required /></label>{(validation || birthday.error) && <p className="auth-error" role="alert">{validation || birthday.error?.message}</p>}<button className="auth-primary" disabled={birthday.isPending}>{birthday.isPending ? 'Guardando…' : 'Continuar a mi workspace'}<span aria-hidden="true">↗</span></button></form><button className="auth-text-button" onClick={() => void signOut()}>Cerrar sesión</button></section></main>;
  return <ChatInterface displayName={account.data.profile.display_name} workspaceName={account.data.workspace.name}
    chats={chats.data?.pages.flat() ?? []} messages={messages.data?.pages.flat() ?? []} activeId={active}
    onSelect={setActive} onNew={() => { setActive(null); send.reset(); }} onSend={text => send.mutateAsync(text).then(() => undefined)} onSignOut={() => void signOut()} onDetectModels={apiKey => detectFn({ data: { apiKey } })}
    pending={send.isPending || (active !== null && messages.isPending)}
    error={validation || send.error?.message || chats.error?.message || messages.error?.message || ''}
    hasMoreChats={!!chats.hasNextPage} hasMoreMessages={!!messages.hasNextPage}
    onMoreChats={() => void chats.fetchNextPage()} onMoreMessages={() => void messages.fetchNextPage()} />;
}
