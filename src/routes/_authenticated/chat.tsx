import { createFileRoute } from '@tanstack/react-router';
import { AccountChat } from '@/components/account-chat';
export const Route = createFileRoute('/_authenticated/chat')({
  head: () => ({ meta: [{ title: 'Tu workspace · Abstract' }, { name: 'description', content: 'Tu espacio personal de conversación con respuestas de prueba.' }, { property: 'og:title', content: 'Tu workspace · Abstract' }, { property: 'og:description', content: 'Conversaciones en tu workspace personal.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: AccountChat,
});
