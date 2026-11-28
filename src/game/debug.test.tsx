import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DebugPanel from './DebugPanel';
import { redact, resetDebugLog, startTurn, updateTurn, logTts, noteInworldStatus, debugStore } from '@/lib/debugLog';
import { handleCraneTalk } from '@/lib/craneTalkEndpoint';

const KEY = 'c2stbGl2ZS1zZWNyZXQta2V5LTEyMzQ1Njc4OTA=';
const SECRETS = [KEY, 'sk-live-abcdefghijklmnop1234', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N'];

describe('debug panel never shows secrets', () => {
  afterEach(() => { resetDebugLog(); vi.unstubAllGlobals(); });
  it('redacts credential fields and credential-looking values, and shortens audio', () => {
    const out = JSON.stringify(redact({ headers: { Authorization: `Basic ${KEY}`, 'X-Api-Key': SECRETS[1] }, apiKey: KEY, token: SECRETS[2], note: `uses Bearer ${KEY} here`, audio: 'A'.repeat(5000), nested: [{ secret: 'x' }] }));
    for (const s of SECRETS) expect(out).not.toContain(s);
    expect(out).toContain('[redacted]'); expect(out).toMatch(/\(5000 chars\)/);
  });
  it('the rendered panel contains none of them, even from raw requests, responses and errors', () => {
    const { container } = render(<DebugPanel/>);
    act(() => {
      const id = startTurn('talk', { headers: { Authorization: `Basic ${KEY}` }, body: { apiKey: KEY, text: 'hello' } });
      updateTurn(id, { response: { reply: 'Hi', debugToken: SECRETS[2], echo: `Bearer ${SECRETS[1]}` }, stt: { source: 'typed', transcript: 'hello' }, brain: { route: 'Inworld Router', model: 'openai/gpt-4o-mini', reply: 'Hi' }, error: new Error(`failed with Basic ${KEY}`) });
      logTts({ source: 'repo pre-generated file', voiceId: 'Conrad', ms: 12, bytes: 2048, text: 'Hi' });
      noteInworldStatus(402, 'LLM');
    });
    container.querySelectorAll('details').forEach(d => { d.open = true; });
    const html = container.innerHTML;
    for (const s of SECRETS) expect(html).not.toContain(s);
    expect(html).toContain('Inworld Router'); expect(html).toContain('out of credits'); expect(debugStore.get().counters.cacheHits).toBe(1);
  });
  it('crane-talk returns safe metadata and never the key or the system prompt', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no credits', { status: 402 })));
    const req = new Request('http://localhost/api/public/crane-talk', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Crane-Speech': '1' }, body: JSON.stringify({ text: 'what do I do now?', character: 'elias' }) });
    const res = await handleCraneTalk(req, KEY);
    const text = await res.text(), data = JSON.parse(text) as { reply: string; meta: Record<string, unknown> };
    expect(text).not.toContain(KEY); expect(text).not.toMatch(/RULES YOU MUST ALWAYS FOLLOW|WHAT YOU KNOW/);
    expect(data.meta).toMatchObject({ sttSource: 'text', llmRoute: 'scripted', intent: 'what-now', llmError: 'llm 402' });
    expect(data.reply).toMatch(/front door/);
  });
});
