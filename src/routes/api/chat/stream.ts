import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/api/chat/stream')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleChatStream } = await import('@/lib/chat-stream.server');
        return handleChatStream(request);
      },
    },
  },
});
