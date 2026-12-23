import { createFileRoute } from '@tanstack/react-router';

// /plugins — conectores de la cuenta.
export const Route = createFileRoute('/_authenticated/_workspace/plugins')({
  head: () => ({ meta: [{ title: 'Plugins · Abstract' }, { name: 'robots', content: 'noindex' }] }),
  component: () => null, // lo dibuja el layout `_workspace`
});
