import { createFileRoute } from '@tanstack/react-router';
import { handleInworldTts } from '@/lib/inworldEndpoint';

export const Route = createFileRoute('/api/public/inworld-tts')({
  server: { handlers: {
    POST: ({ request }) => handleInworldTts(request, process.env['INWORLD_API_KEY']),
  } },
});