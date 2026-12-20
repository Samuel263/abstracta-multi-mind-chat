import { createFileRoute } from '@tanstack/react-router';
import { AccountChat } from '@/components/account-chat';

// Layout sin ruta propia: una sola instancia del workspace para /chat y /c/:chatId,
// así abrir otro chat no reinicia modelos, ajustes ni la conversación en curso.
export const Route = createFileRoute('/_authenticated/_workspace')({
  component: AccountChat,
});
