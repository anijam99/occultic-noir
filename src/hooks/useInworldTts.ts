import { useCallback, useEffect, useRef, useState } from 'react';
import { prefetch, speak as startSpeech, type Speech, type SpeechOptions } from '@/lib/inworldTts';

export function useInworldTts() {
  const current = useRef<Speech | null>(null);
  const logged = useRef(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stop = useCallback(() => { current.current?.stop(); current.current = null; setSpeaking(false); }, []);
  const speak = useCallback((text: string, options: SpeechOptions = {}) => {
    stop(); setError(null);
    const next = startSpeech(text, options);
    current.current = next; setSpeaking(true);
    void next.done.catch(() => {
      if (current.current !== next) return;
      const message = 'Crane’s speech is unavailable; dialogue remains readable.';
      setError(message);
      if (!logged.current) { console.error(message); logged.current = true; }
    }).finally(() => {
      if (current.current === next) { current.current = null; setSpeaking(false); }
    });
    return next;
  }, [stop]);
  useEffect(() => () => { current.current?.stop(); current.current = null; }, []);
  return { speak, stop, prefetch, speaking, error };
}