import { createFileRoute, redirect } from '@tanstack/react-router';
import { isChatId } from '@/lib/chat-rules';

// /c/:chatId — URL única y permanente de cada chat (el id es el uuid de la conversación).
// Solo se carga si el chat es del usuario; si no, el workspace avisa y vuelve a la página principal (/).
export const Route = createFileRoute('/_authenticated/_workspace/c/$chatId')({
  beforeLoad: ({ params }) => { if (!isChatId(params.chatId)) throw redirect({ to: '/', replace: true }); },
  head: () => ({ meta: [{ title: 'Chat · Abstract' }, { name: 'robots', content: 'noindex' }] }),
  component: () => null, // lo dibuja el layout `_workspace`
});
