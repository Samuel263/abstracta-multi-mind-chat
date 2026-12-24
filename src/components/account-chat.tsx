import { t } from '@/lib/i18n';
import { useEffect, useState, type FormEvent, useRef } from 'react';
import { infiniteQueryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { supabase } from '@/integrations/supabase/client';
import { PluginsPage, usePluginReturn } from './plugins-page';
import { useActivePlugins } from './use-active-plugins';
import { usePageVisible } from '@/hooks/use-page-visible';
import { loadAccount, loadChat, loadChats, loadMessages, markChatRead, saveBirthday } from '@/lib/account.functions';
import { detectModelProvider } from '@/lib/models.functions';
import { generateChatSuggestions, loadChatSuggestions } from '@/lib/chat-suggestions.functions';
import { loadProfile, removeAvatar, uploadAvatar } from '@/lib/avatar';
import { saveStopped } from '@/lib/stopped-reply.functions';
import { generateChatTitle } from '@/lib/chat-title.functions';
import type { SuggestionsResult } from '@/lib/chat-suggestions';
import { streamModelMessage } from '@/lib/chat-stream';
import { loadSavedModels, saveCloudModel, updateCloudModel, loadSavedModelOptions, selectCloudModel, deleteCloudModel, importBrowserModels } from '@/lib/saved-models.functions';
import { modelStore } from '@/lib/model-store';
import { settingsStore } from '@/lib/settings-store';
import { DATASET_IDS } from '@/lib/datasets';
import { notifyReplyReady, shouldNotify } from '@/lib/notifications';
import { loadUserSettings, saveUserSettings } from '@/lib/user-settings.functions';
import { birthdaySchema, isChatId, needsBirthday, type ChatMessage, type ChatSummary } from '@/lib/chat-rules';
import { ChatInterface } from './chat-interface';
import { hasActions, resumeFallback, resumeNote, trimAfterActions, withLinks, type ActionOutcome } from '@/lib/plugin-actions';
import { composeContent, limitImages, parseContent, plainText } from '@/lib/attachments';
import { storeAttachment } from '@/lib/attachments-client';
import { detectVision } from '@/lib/model-vision';
import { clearThoughts, loadThoughtSeconds, loadThoughts, saveThoughts } from '@/lib/thoughts';

const MESSAGE_PAGE = 100;

export function AccountChat() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const accountFn = useServerFn(loadAccount), chatsFn = useServerFn(loadChats), messagesFn = useServerFn(loadMessages), chatFn = useServerFn(loadChat), markReadFn = useServerFn(markChatRead);
  const birthdayFn = useServerFn(saveBirthday), detectFn = useServerFn(detectModelProvider);
  const suggestionsFn = useServerFn(loadChatSuggestions), generateSuggestionsFn = useServerFn(generateChatSuggestions), generateTitleFn = useServerFn(generateChatTitle);
  const loadModelsFn = useServerFn(loadSavedModels), saveModelFn = useServerFn(saveCloudModel), selectModelFn = useServerFn(selectCloudModel), deleteModelFn = useServerFn(deleteCloudModel), updateModelFn = useServerFn(updateCloudModel), modelOptionsFn = useServerFn(loadSavedModelOptions), importModelsFn = useServerFn(importBrowserModels);
  const loadSettingsFn = useServerFn(loadUserSettings), saveSettingsFn = useServerFn(saveUserSettings);
  // El chat abierto sale de la URL (/c/:chatId): enlazable, con historial del navegador y sin estado duplicado.
  const { chatId } = useParams({ strict: false }) as { chatId?: string };
  const active = isChatId(chatId) ? chatId : null;
  const onPluginsPage = useLocation({ select: location => location.pathname === '/plugins' });
  const activeRef = useRef(active);
  activeRef.current = active;
  const [validation, setValidation] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [notice, setNotice] = useState('');
  const [thinking, setThinking] = useState('');
  const [searching, setSearching] = useState<string | null>(null);
  const thoughts = useRef('');
  const [thinkingSeconds, setThinkingSeconds] = useState(0);
  const startedAt = useRef(0);
  const thoughtFor = useRef(0);
  // Incógnito: la conversación vive solo en memoria y se pierde al salir.
  const [incognito, setIncognito] = useState(false);
  const [temporary, setTemporary] = useState<ChatMessage[]>([]);
  const incognitoRef = useRef(false);
  const session = useRef(0);
  const account = useQuery({ queryKey: ['account'], queryFn: () => accountFn(), retry: false });
  const ready = !!account.data && !needsBirthday(account.data.profile.birthday);
  const chats = useInfiniteQuery({ queryKey: ['chats'], queryFn: ({ pageParam }) => chatsFn({ data: { offset: pageParam } }), initialPageParam: 0, getNextPageParam: (last, all) => last.length === 30 ? all.flat().length : undefined, enabled: ready });
  const messagesQuery = (id: string) => infiniteQueryOptions({ queryKey: ['messages', id], queryFn: ({ pageParam }) => messagesFn({ data: { id, offset: pageParam } }), initialPageParam: 0, getNextPageParam: (last: ChatMessage[], all: ChatMessage[][]) => last.length === MESSAGE_PAGE ? all.flat().length : undefined });
  const chatMeta = useQuery({ queryKey: ['chat', active], queryFn: () => chatFn({ data: { id: active ?? '' } }), enabled: ready && !!active, retry: false });
  const messages = useInfiniteQuery({ ...messagesQuery(active ?? ''), enabled: ready && !!active });
  // Las sugerencias se guardan por chat: al refrescar se leen de la base y no se vuelven a generar.
  const suggestions = useQuery({ queryKey: ['suggestions', active], queryFn: () => suggestionsFn({ data: { id: active ?? '' } }), enabled: ready && !!active, retry: false, staleTime: Infinity, refetchOnWindowFocus: false });
  const birthday = useMutation({ mutationFn: (value: string) => birthdayFn({ data: value }), onSuccess: async () => { await cache.invalidateQueries({ queryKey: ['account'] }); } });
  const userId = account.data?.userId;
  // Leído = el chat está abierto, con sus mensajes cargados y la pestaña a la vista.
  const visible = usePageVisible();
  const activeUnread = !!chats.data?.pages.flat().find(chat => chat.id === active)?.unread;
  useEffect(() => {
    if (!active || !visible || !messages.data) return;
    cache.setQueryData<{ pages: ChatSummary[][]; pageParams: unknown[] }>(['chats'], old => old && { ...old, pages: old.pages.map(page => page.map(chat => chat.id === active && chat.unread ? { ...chat, unread: false } : chat)) });
    void markReadFn({ data: { id: active } }).catch(() => undefined);
  }, [active, visible, messages.dataUpdatedAt, activeUnread]); // eslint-disable-line react-hooks/exhaustive-deps
  usePluginReturn(userId ?? '', () => void navigate({ to: '/plugins', replace: true }));
  const activePlugins = useActivePlugins(userId ?? '');
  const profile = useQuery({ queryKey: ['profile', userId], queryFn: loadProfile, enabled: !!userId });
  const avatar = useMutation({
    mutationFn: (file: File | null) => (file ? uploadAvatar(file) : removeAvatar()),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['profile'] }),
  });
  // Chat inexistente o de otra cuenta: se avisa y se vuelve al inicio.
  useEffect(() => {
    if (active && chatMeta.data === null) { setNotice(t('Ese chat no existe o no es tuyo.')); void navigate({ to: '/', replace: true }); }
  }, [active, chatMeta.data, navigate]);
  useEffect(() => {
    if (chatMeta.data?.title) document.title = chatMeta.data.title;
    return () => { document.title = 'Abstract'; };
  }, [active, chatMeta.data?.title]);
  useEffect(() => {
    if (!userId) return;
    void modelStore.connect(userId, {
      load: () => loadModelsFn(),
      save: data => saveModelFn({ data }),
      update: data => updateModelFn({ data }),
      select: id => selectModelFn({ data: { id } }),
      remove: id => deleteModelFn({ data: { id } }),
      importLegacy: (models, selectedId) => importModelsFn({ data: { models, selectedId } }),
    });
    return () => modelStore.setOwner(null);
  }, [userId, loadModelsFn, saveModelFn, updateModelFn, selectModelFn, deleteModelFn, importModelsFn]);
  useEffect(() => {
    if (!userId) return;
    void settingsStore.connect({ load: () => loadSettingsFn(), save: settings => saveSettingsFn({ data: settings }) });
    return () => settingsStore.disconnect();
  }, [userId, loadSettingsFn, saveSettingsFn]);
  // Clic en una notificación mostrada por el service worker.
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) return;
    function onMessage(event: MessageEvent<{ type?: string; chatId?: unknown }>) {
      const id = event.data?.chatId;
      if (event.data?.type === 'open-chat' && typeof id === 'string' && isChatId(id)) void navigate({ to: '/c/$chatId', params: { chatId: id } });
    }
    worker.addEventListener('message', onMessage);
    return () => worker.removeEventListener('message', onMessage);
  }, [navigate]);
  const [generating, setGenerating] = useState<{ chatId: string | null; text: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const partial = useRef('');
  const saveStoppedFn = useServerFn(saveStopped);
  const send = useMutation({
    onMutate: (text: string) => {
      abort.current = new AbortController();
      partial.current = '';
      thoughts.current = ''; setThinking(''); setSearching(null);
      startedAt.current = Date.now(); thoughtFor.current = 0; setThinkingSeconds(0);
      setGenerating({ chatId: active, text });
      setStreamingText(''); setNotice('');
      // Las sugerencias anteriores ya no aplican a la conversación que va a cambiar.
      if (active) cache.setQueryData<SuggestionsResult>(['suggestions', active], old => ({ available: old?.available ?? true, suggestions: [] }));
      return { chatId: active, temporary: incognitoRef.current, session: session.current };
    },
    mutationFn: async (text: string) => {
      const signal = abort.current?.signal;
      const snapshot = modelStore.getSnapshot();
      if (snapshot.loading) throw new Error(t('Tus modelos aún se están cargando. Inténtalo de nuevo en un momento.'));
      const model = modelStore.selected();
      const isTemporary = incognitoRef.current && active === null;
      const isNewChat = active === null;
      if (!model) { modelStore.openAdd(); throw new Error(t('Agrega un modelo con tu API key para empezar a conversar.')); }
      let switched: { from: string; to: string; reason: string } | null = null;
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) throw new Error(t('Tu sesión expiró. Vuelve a iniciar sesión.'));
      // Fuera de incógnito las imágenes se suben al almacenamiento; en incógnito no salen de memoria.
      let content = text;
      const parsed = parseContent(text);
      if (!isTemporary && parsed.images.length) content = composeContent(parsed.text, await Promise.all(parsed.images.map(image => storeAttachment(data.session.user.id, image))));
      return streamModelMessage({
        ...(signal ? { signal } : {}),
        ...(isTemporary ? { temporary: true, history: limitImages(temporary.slice(-40), 8, 1_000_000).map(({ role, content }) => ({ role: role as 'user' | 'assistant', content })) } : {}),
        vision: await detectVision(model.provider, model.modelId),
        conversationId: active, text: content, modelId: model.id, failover: settingsStore.get().autoFailover, skipFallback: settingsStore.get().fallbackDisabled, accessToken: data.session.access_token,
        onSearch: setSearching,
        onDelta: delta => {
          setSearching(null);
          if (thoughts.current && !thoughtFor.current) { thoughtFor.current = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)); setThinkingSeconds(thoughtFor.current); }
          partial.current += delta; setStreamingText(current => current + delta); },
        onReset: () => { setSearching(null); partial.current = ''; thoughts.current = ''; thoughtFor.current = 0; setThinkingSeconds(0); setStreamingText(''); setThinking(''); },
        web: settingsStore.get().webSearch, reasoning: settingsStore.get().reasoning, calendar: settingsStore.get().googleCalendar, gmail: settingsStore.get().gmail, drive: settingsStore.get().googleDrive, docs: settingsStore.get().googleDocs, sheets: settingsStore.get().googleSheets, slides: settingsStore.get().googleSlides, grokipedia: settingsStore.get().grokipedia, wikipedia: settingsStore.get().wikipedia, datasets: DATASET_IDS.filter(id => settingsStore.get()[id]), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        onThinking: text => { thoughts.current += text; setThinking(thoughts.current); },
        onSwitch: ({ from, to, reason }) => { switched = { from, to, reason }; setNotice(`${from} ${reason}. Probando con ${to}…`); },
      }).then(result => { if (switched) setNotice(`Esta respuesta vino de ${switched.to}: ${switched.from} ${switched.reason}.`); else setNotice(''); return { ...result, modelId: model.id, isNewChat }; })
        .catch(async (failure: unknown) => {
          // Detenida por el usuario: se conserva lo que ya se había escrito.
          if (!signal?.aborted || !partial.current.trim()) throw failure;
          setNotice('');
          if (isTemporary) return { conversationId: '', modelId: model.id, isNewChat };
          const saved = await saveStoppedFn({ data: { conversationId: active, text: content, reply: partial.current, thinking: thoughts.current, seconds: thoughtFor.current } });
          return { conversationId: saved.conversationId, modelId: model.id, isNewChat };
        });
    },
    onError: () => {
      setStreamingText(''); setNotice('');
      // Si se detuvo cuando el servidor ya estaba guardando, esto muestra lo que de verdad quedó.
      if (abort.current?.signal.aborted) for (const key of ['chats', 'messages', 'suggestions']) void cache.invalidateQueries({ queryKey: [key] });
    },
    onSettled: () => { setGenerating(null); setSearching(null); },
    onSuccess: async (result, text, origin) => {
      if (origin?.temporary) {
        // Si ya se salió del chat temporal, la respuesta se descarta.
        if (origin.session === session.current) {
          const stamp = `${Date.now()}`;
          setTemporary(current => [...current, { id: `u-${stamp}`, role: 'user', content: text }, { id: `a-${stamp}`, role: 'assistant', content: trimAfterActions(partial.current), thinking: thoughts.current, thinkingSeconds: thoughtFor.current }]);
        }
        setStreamingText('');
        return;
      }
      const id = result.conversationId;
      saveThoughts(id, trimAfterActions(partial.current), thoughts.current, thoughtFor.current);
      // No se avisa si el usuario detuvo la respuesta.
      if (!abort.current?.signal.aborted && shouldNotify(settingsStore.get(), activeRef.current === origin?.chatId)) {
        void notifyReplyReady({ chatId: id, prompt: plainText(text), onOpen: () => void navigate({ to: '/c/$chatId', params: { chatId: id } }) });
      }
      // En segundo plano: la IA propone los siguientes pasos, se guardan y aparecen como chips sin bloquear nada.
      // Primer mensaje de un chat nuevo: la IA le pone nombre y queda guardado (sustituye al provisional).
      if (result.isNewChat) void generateTitleFn({ data: { conversationId: id, modelId: result.modelId } }).then(({ title }) => {
        if (!title) return;
        cache.setQueryData<ChatSummary | null>(['chat', id], old => old ? { ...old, title } : old);
        return cache.invalidateQueries({ queryKey: ['chats'] });
      }).catch(() => undefined);
      // Con un permiso pendiente la respuesta aún no termina: las sugerencias esperan.
      if (!hasActions(partial.current)) void generateSuggestionsFn({ data: { conversationId: id, modelId: result.modelId } }).then(found => { cache.setQueryData(['suggestions', id], found); }).catch(() => undefined);
      cache.invalidateQueries({ queryKey: ['chats'] }).catch(() => undefined);
      try {
        if (id === active) {
          // Chat abierto: refresca y, si hay más de una página, avanza hasta el final para que el mensaje nuevo siempre aparezca.
          let lastPage = (await messages.refetch()).data?.pages.at(-1);
          for (let guard = 0; lastPage?.length === MESSAGE_PAGE && guard < 200; guard += 1) {
            const next = await messages.fetchNextPage();
            if (next.isError) break;
            lastPage = next.data?.pages.at(-1);
          }
        } else if (!result.isNewChat) {
          // El usuario cambió de chat mientras se generaba: se actualiza sin sacarlo de donde está.
          await cache.resetQueries({ queryKey: ['messages', id] });
        } else if (activeRef.current === null && !window.location.pathname.startsWith('/plugins')) {
          // Chat nuevo: deja sus mensajes listos antes de abrirlo para que no parpadee vacío.
          await cache.fetchInfiniteQuery(messagesQuery(id));
          await navigate({ to: '/c/$chatId', params: { chatId: id } });
        }
      } finally {
        setStreamingText('');
      }
    },
  });
  // Respondido el permiso, la IA termina el mismo mensaje.
  const [continuation, setContinuation] = useState<{ messageId: string; chatId: string | null; text: string } | null>(null);
  const resume = useMutation({
    mutationFn: async ({ messageId, outcomes, chatId }: { messageId: string; outcomes: ActionOutcome[]; chatId: string | null }) => {
      const controller = new AbortController();
      abort.current = controller;
      const isTemporary = incognitoRef.current && chatId === null;
      const started = session.current;
      const model = modelStore.selected();
      const fallback = resumeFallback(outcomes);
      const links = outcomes.flatMap(item => item.url ? [item.url] : []);
      if (!model) throw new Error(fallback);
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) throw new Error(t('Tu sesión expiró. Vuelve a iniciar sesión.'));
      let text = '';
      const show = () => setContinuation({ messageId, chatId, text });
      show(); setNotice('');
      if (chatId) cache.setQueryData<SuggestionsResult>(['suggestions', chatId], old => ({ available: old?.available ?? true, suggestions: [] }));
      try {
        await streamModelMessage({
          signal: controller.signal, accessToken: data.session.access_token, conversationId: chatId, text: resumeNote(outcomes), modelId: model.id,
          failover: settingsStore.get().autoFailover, skipFallback: settingsStore.get().fallbackDisabled, vision: false,
          resume: { messageId: isTemporary ? null : messageId, fallback, links },
          ...(isTemporary ? { temporary: true, history: limitImages(temporary.slice(-40), 0, 1_000_000).map(({ role, content }) => ({ role: role as 'user' | 'assistant', content })) } : {}),
          onDelta: delta => { text += delta; show(); },
          onReset: () => { text = ''; show(); },
        });
        if (isTemporary) {
          if (started === session.current) setTemporary(current => current.map(item => item.id === messageId ? { ...item, content: `${item.content.trimEnd()}\n\n${withLinks(text.trim() || fallback, links)}` } : item));
        } else if (chatId) {
          const before = cache.getQueryData(messagesQuery(chatId).queryKey)?.pages.flat().find(item => item.id === messageId)?.content;
          await cache.refetchQueries({ queryKey: ['messages', chatId] });
          const after = cache.getQueryData(messagesQuery(chatId).queryKey)?.pages.flat().find(item => item.id === messageId)?.content;
          // Los pensamientos guardados en el dispositivo se buscan por el texto de la respuesta.
          if (before && after) saveThoughts(chatId, after, loadThoughts(chatId, before), loadThoughtSeconds(chatId, before));
          void generateSuggestionsFn({ data: { conversationId: chatId, modelId: model.id } }).then(found => { cache.setQueryData(['suggestions', chatId], found); }).catch(() => undefined);
        }
      } finally {
        setContinuation(null);
      }
    },
  });
  function resetTemporary() {
    session.current += 1;
    setTemporary([]); setStreamingText(''); setThinking(''); setNotice('');
  }
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    function onIncognito(event: Event) {
      const on = !!(event as CustomEvent<boolean>).detail;
      if (!on && incognitoRef.current) { abort.current?.abort(); resetTemporary(); sendRef.current.reset(); }
      incognitoRef.current = on;
      setIncognito(on);
    }
    window.addEventListener('abstract:incognito', onIncognito);
    return () => window.removeEventListener('abstract:incognito', onIncognito);
  }, []);
  async function signOut() {
    await cache.cancelQueries(); cache.clear();
    clearThoughts();
    const { error } = await supabase.auth.signOut();
    if (error) { setValidation(t('No se pudo cerrar sesión. Inténtalo nuevamente.')); return; }
    modelStore.setOwner(null);
    await navigate({ to: '/auth', replace: true });
  }
  function submitBirthday(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = birthdaySchema.safeParse(String(new FormData(event.currentTarget).get('birthday')));
    if (!parsed.success) { setValidation(parsed.error.issues[0]?.message ?? t('Revisa la fecha.')); return; }
    setValidation(''); birthday.mutate(parsed.data);
  }
  if (account.isPending) return <main className="auth-page loading-page"><span className="ws-loading-logo" role="status" aria-label={t("Preparando tu workspace")} /></main>;
  if (account.error || !account.data) return <main className="auth-page"><section className="auth-card"><h1>{t("Tu espacio está casi listo")}</h1><p role="alert">{t(account.error?.message ?? t('No se pudo cargar tu cuenta.'))}</p><button className="auth-primary" onClick={() => void account.refetch()}>{t("Volver a intentar")}</button><button className="auth-text-button" onClick={() => void signOut()}>{t("Cerrar sesión")}</button></section></main>;
  if (!ready) return <main className="auth-page"><section className="auth-card"><div className="auth-eyebrow">{t("UN ÚLTIMO PASO")}</div><h1>{t("Hola,")} {account.data.profile.display_name}</h1><p>{t("¿Cuándo es tu cumpleaños? Lo guardaremos en tu perfil privado y no volveremos a preguntártelo.")}</p><form onSubmit={submitBirthday}><label>{t("Tu cumpleaños")}<input name="birthday" type="date" required /></label>{(validation || birthday.error) && <p className="auth-error" role="alert">{t(validation || birthday.error?.message)}</p>}<button className="auth-primary" disabled={birthday.isPending}>{birthday.isPending ? t('Guardando…') : t('Continuar a mi workspace')}<span aria-hidden="true">↗</span></button></form><button className="auth-text-button" onClick={() => void signOut()}>{t("Cerrar sesión")}</button></section></main>;
  // La respuesta en curso solo se dibuja en el chat que la pidió.
  const here = !!generating && generating.chatId === active;
  return <ChatInterface activePlugins={activePlugins} {...(onPluginsPage ? { page: <PluginsPage userId={userId ?? ''} /> } : {})} onPlugins={() => void navigate({ to: '/plugins' })} generating={send.isPending ? generating : null} {...((send.isPending && here) || (resume.isPending && resume.variables?.chatId === active) ? { onStop: () => abort.current?.abort() } : {})} continuation={continuation?.chatId === active ? continuation : null} onResolve={(messageId, outcomes) => resume.mutate({ messageId, outcomes, chatId: active })} email={profile.data?.email ?? ''} avatarUrl={profile.data?.avatarUrl ?? null} onAvatarChange={file => avatar.mutate(file)} onAvatarRemove={() => avatar.mutate(null)} photoBusy={avatar.isPending} photoError={avatar.error?.message ?? ''} displayName={account.data.profile.display_name} workspaceName={account.data.workspace.name}
    chats={chats.data?.pages.flat() ?? []} incognito={incognito} messages={incognito && !active ? temporary : messages.data?.pages.flat() ?? []} activeId={active} {...(chatMeta.data?.title ? { activeTitle: chatMeta.data.title } : {})} streamingText={here ? streamingText : ''} thinking={here && send.isPending ? thinking : ''} thinkingSeconds={thinkingSeconds} searching={here && send.isPending ? searching : null} notice={here || !generating ? notice : ''} suggestions={suggestions.data?.suggestions ?? []} {...(send.isPending && here && send.variables ? { pendingText: send.variables } : {})}
    onSelect={id => void navigate({ to: '/c/$chatId', params: { chatId: id } })} onNew={() => { void navigate({ to: '/' }); if (incognito) { abort.current?.abort(); resetTemporary(); } setStreamingText(''); setNotice(''); if (!send.isPending) send.reset(); }} onSend={text => send.mutateAsync(text).then(() => undefined)} onSignOut={() => void signOut()} onDetectModels={apiKey => detectFn({ data: { apiKey } })} onListModelOptions={id => modelOptionsFn({ data: { id } })}
    pending={send.isPending || resume.isPending || (active !== null && messages.isPending)}
    error={validation || (send.error?.name === 'AbortError' ? '' : send.error?.message) || (resume.error?.name === 'AbortError' ? '' : resume.error?.message) || chats.error?.message || messages.error?.message || ''}
    hasMoreChats={!!chats.hasNextPage} hasMoreMessages={!!messages.hasNextPage}
    onMoreChats={() => void chats.fetchNextPage({ cancelRefetch: false })} onMoreMessages={() => void messages.fetchNextPage()} />;
}
