import { describe, expect, it } from 'vitest';
import { RateLimiter } from '@/game/craneBrain';
import { logTts, resetDebugLog, startTurn, timingSummary, updateTurn } from '@/lib/debugLog';
import { replyCacheKey } from '@/lib/craneTalkEndpoint';
import type { TalkContext } from '@/game/craneBrain';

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
  it('counts live LLM timings under the label the game logs, not cached replies', () => {
    resetDebugLog();
    const a = startTurn('ask', {}); updateTurn(a, { brain: { route: 'Inworld Router', ms: 800, reply: 'y' } });
    const b = startTurn('ask', {}); updateTurn(b, { brain: { route: 'reply cache (same question, same state)', ms: 1, reply: 'y' } });
    expect(timingSummary()).toMatchObject({ llmMs: 800, samples: { llm: 1 } });
  });
  it('caches a reply by question and game state, not by wording or history', () => {
    const base: TalkContext = { character: 'samuel', question: 'Where were you on Friday?', focusId: null, focusDiscussed: false, clues: ['knife'], discussed: [], calls: [], room: 'LIVING ROOM', objective: 'x', history: [] };
    expect(replyCacheKey({ ...base, question: 'where were you on friday' })).toBe(replyCacheKey(base));
    expect(replyCacheKey({ ...base, clues: ['knife', 'note'] })).not.toBe(replyCacheKey(base));
    expect(replyCacheKey({ ...base, tone: 'loud' })).not.toBe(replyCacheKey(base));
    expect(replyCacheKey({ ...base, character: 'odessa' })).not.toBe(replyCacheKey(base));
  });
});