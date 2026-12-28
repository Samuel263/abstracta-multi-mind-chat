import { createFileRoute } from '@tanstack/react-router';

// / — página principal: nueva conversación. Es lo primero que ve quien entra a la plataforma;
// sin sesión, el layout `_authenticated` lo manda a /auth.
export const Route = createFileRoute('/_authenticated/_workspace/')({
  head: () => ({ meta: [{ title: 'Panda' }, { name: 'description', content: 'Tu espacio personal de conversación en Panda.' }, { property: 'og:title', content: 'Panda' }, { property: 'og:description', content: 'Conversaciones en tu workspace personal.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: () => null, // lo dibuja el layout `_workspace`
});
