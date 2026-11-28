import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLAUDE_MODEL, clearReplyCache, handleCraneTalk, resetInworldSkip } from '@/lib/craneTalkEndpoint';

const INWORLD = 'aW53b3JsZC10ZXN0LWtleQ==', CLAUDE = 'sk-ant-test-key-not-real';
const talk = (text = 'who is Samuel?') => new Request('http://localhost/api/public/crane-talk', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Crane-Speech': '1' }, body: JSON.stringify({ text, character: 'elias' }) });
const claudeReply = (text: string) => new Response(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: CLAUDE_MODEL, content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } }), { status: 200, headers: { 'Content-Type': 'application/json' } });

describe('crane-talk asks Inworld first, then Claude, then the script', () => {
  // The endpoint runs on the server; the Anthropic SDK refuses to start where it sees a browser `window` (jsdom here).
  beforeEach(() => { vi.stubGlobal('window', undefined); resetInworldSkip(); clearReplyCache(); });
  afterEach(() => vi.unstubAllGlobals());
  it('uses Claude Haiku when Inworld is out of credit, skips Inworld after that, and never echoes a key', async () => {
    const seen: { url: string; body: Record<string, unknown> }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => { const url = String(input instanceof Request ? input.url : input); if (url.includes('inworld')) { seen.push({ url, body: {} }); return new Response('no credit', { status: 402 }); } seen.push({ url, body: JSON.parse(String(init?.body ?? '{}')) }); return claudeReply('The kid? Saint Sam. Apologises to flies.'); }));
    const res = await handleCraneTalk(talk(), INWORLD, CLAUDE); const text = await res.text(); const data = JSON.parse(text);
    expect(data.reply).toMatch(/Saint Sam/); expect(data.meta).toMatchObject({ llmRoute: 'claude', model: CLAUDE_MODEL });
    expect(seen[0]!.url).toMatch(/inworld/); expect(seen[1]!.url).toMatch(/api\.anthropic\.com\/v1\/messages/);
    expect(seen[1]!.body).toMatchObject({ model: 'claude-haiku-5-5', thinking: { type: 'disabled' }, output_config: { effort: 'low' } });
    expect(typeof seen[1]!.body['system']).toBe('string'); expect((seen[1]!.body['messages'] as { role: string }[])[0]!.role).toBe('user');
    expect(text).not.toContain(CLAUDE); expect(text).not.toContain(INWORLD);
    seen.length = 0; await handleCraneTalk(talk('and Odessa?'), INWORLD, CLAUDE); expect(seen.map(s => s.url).some(u => u.includes('inworld'))).toBe(false);
  });
  it('answers with Inworld when it works (Claude untouched), and with the script when nothing does', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => { const url = String(input instanceof Request ? input.url : input); urls.push(url);
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Inworld here.' } }] }), { status: 200 }); }));
    const viaInworld = await (await handleCraneTalk(talk(), INWORLD, CLAUDE)).json();
    expect(viaInworld.meta.llmRoute).toBe('inworld-router'); expect(viaInworld.reply).toBe('Inworld here.'); expect(urls.some(u => u.includes('anthropic'))).toBe(false);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 503 })));
    const scripted = await (await handleCraneTalk(talk('what do I do now?'), undefined, CLAUDE)).json();
    expect(scripted.meta.llmRoute).toBe('scripted'); expect(scripted.reply).toMatch(/front door/);
  });
});
