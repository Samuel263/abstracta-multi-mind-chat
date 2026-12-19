import { createFileRoute } from '@tanstack/react-router';
import { AuthScreen } from '@/components/auth-screen';
export const Route = createFileRoute('/auth')({
  head: () => ({ meta: [{ title: 'Acceso · Abstract' }, { name: 'description', content: 'Inicia sesión o crea tu cuenta personal en Abstract.' }, { property: 'og:title', content: 'Acceso · Abstract' }, { property: 'og:description', content: 'Tu workspace personal en Abstract.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: AuthScreen,
});
