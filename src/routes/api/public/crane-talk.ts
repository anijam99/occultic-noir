import { createFileRoute } from '@tanstack/react-router';
import { handleCraneTalk } from '@/lib/craneTalkEndpoint';

export const Route = createFileRoute('/api/public/crane-talk')({
  server: { handlers: {
    POST: ({ request }) => handleCraneTalk(request, process.env['INWORLD_API_KEY'], process.env['ANTHROPIC_API_KEY']),
  } },
});
