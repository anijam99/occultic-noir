import { createFileRoute } from "@tanstack/react-router";
import Game from '@/game/Game';

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({ meta: [
    { title: 'Occultic Noir — A First-Person Mystery' },
    { name: 'description', content: 'A voice-driven occult noir: possessed by a murdered detective, you search his apartment, phone a witch, an angel and a vampire, and name his killer before dawn.' },
    { property: 'og:title', content: 'Occultic Noir — A First-Person Mystery' },
    { property: 'og:description', content: 'Murdered Friday. Judged at dawn. Talk to his ghost, call the living, and name his killer.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Game,
});
