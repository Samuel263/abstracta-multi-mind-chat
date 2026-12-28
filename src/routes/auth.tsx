import { createFileRoute } from '@tanstack/react-router';
import { AuthScreen } from '@/components/auth-screen';
export const Route = createFileRoute('/auth')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string | undefined } => ({ redirect: typeof search['redirect'] === 'string' ? search['redirect'] : undefined }),
  head: () => ({ meta: [{ title: 'Acceso · Panda' }, { name: 'description', content: 'Inicia sesión o crea tu cuenta personal en Panda.' }, { property: 'og:title', content: 'Acceso · Panda' }, { property: 'og:description', content: 'Tu workspace personal en Panda.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: AuthScreen,
});
