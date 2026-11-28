import { describe, expect, it } from 'vitest';
import { RateLimiter } from '@/game/craneBrain';
import { logTts, resetDebugLog, startTurn, timingSummary, updateTurn } from '@/lib/debugLog';

describe('cost guard and timings', () => {
  it('caps a session after its live questions and says so', () => {
    const l = new RateLimiter(100, 60_000, 3);
    expect([1, 2, 3].map(i => l.allow(i))).toEqual([true, true, true]);
    expect(l.capped).toBe(true); expect(l.allow(4)).toBe(false);
    const busy = new RateLimiter(1, 60_000, 10); busy.allow(0);
    expect(busy.allow(1)).toBe(false); expect(busy.capped).toBe(false);
  });
  it('reports median timings of live Inworld calls only', () => {
    resetDebugLog();
    for (const [stt, llm] of [[300, 600], [500, 900], [400, 700]] as const) { const id = startTurn('ask', {}); updateTurn(id, { stt: { source: 'Inworld STT', ms: stt, transcript: 'x' }, brain: { route: 'inworld-router', ms: llm, reply: 'y' }, roundTripMs: stt + llm }); }
    const id = startTurn('ask', {}); updateTurn(id, { stt: { source: 'typed', ms: 1, transcript: 'x' }, brain: { route: 'claude', ms: 5, reply: 'y' } });
    logTts({ source: 'Inworld TTS stream', voiceId: 'Conrad', ms: 250, text: 'a' }); logTts({ source: 'repo pre-generated file', voiceId: 'Conrad', ms: 12, text: 'b' });
    expect(timingSummary()).toMatchObject({ sttMs: 400, llmMs: 700, ttsMs: 250, cachedVoiceMs: 12, samples: { stt: 3, llm: 3, tts: 1 } });
  });
});
