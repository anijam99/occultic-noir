import { afterEach, describe, expect, it, vi } from 'vitest';
import { readAudioStream } from './inworldTts';
import { handleInworldTts } from './inworldEndpoint';

afterEach(() => vi.unstubAllGlobals());
function request(body: unknown) {
  return new Request('https://game.example/api/public/inworld-tts', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Crane-Speech': '1', Origin: 'https://game.example' }, body: JSON.stringify(body),
  });
}
describe('Inworld speech protocol', () => {
  it('buffers partial lines and reads the final unterminated line', async () => {
    const values: number[][] = [];
    const encoded = new TextEncoder().encode('{"result":{"audioContent":"AQI="}}\n{"result":{"audioContent":"Aw=="}}');
    const body = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(encoded.slice(0, 12)); c.enqueue(encoded.slice(12, 40)); c.enqueue(encoded.slice(40)); c.close(); } });
    await readAudioStream(body, async bytes => { values.push([...bytes]); });
    expect(values).toEqual([[1, 2], [3]]);
  });
  it('rejects an error line without exposing provider details', async () => {
    const body = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode('{"error":{"message":"provider detail"}}\n')); c.close(); } });
    await expect(readAudioStream(body, async () => {})).rejects.toThrow('Inworld could not generate this spoken line.');
  });
  it('limits lines to 1000 characters', async () => {
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    expect((await handleInworldTts(request({ text: 'a'.repeat(1001) }), 'test-only')).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('rejects invalid voice IDs', async () => {
    expect((await handleInworldTts(request({ text: 'Hello', voiceId: 'bad/voice' }), 'test-only')).status).toBe(400);
  });
  /** Fake Inworld: the voice list (empty, so voices are kept as written) and then the given TTS responses. */
  const inworld = (...tts: Response[]) => vi.fn(async (url: string, _init?: RequestInit) => { void _init; return String(url).includes('/voices/v1/') ? Response.json({ voices: [] }) : (tts.length > 1 ? tts.shift()! : tts[0]!); });
  const ttsCalls = (m: ReturnType<typeof inworld>) => m.mock.calls.filter(c => String(c[0]).includes('voice:stream')).map(c => JSON.parse(String((c[1] as RequestInit).body)) as { voice_id: string });
  it('uses the male Conrad voice and model configuration', async () => {
    const fetchMock = inworld(new Response('audio')); vi.stubGlobal('fetch', fetchMock);
    expect((await handleInworldTts(request({ text: 'Fine. You’ll do.' }), 'test-only')).status).toBe(200);
    expect(ttsCalls(fetchMock)[0]).toEqual({ text: 'Fine. You’ll do.', model_id: 'inworld-tts-2', voice_id: 'Conrad', audio_config: { audio_encoding: 'MP3', speaking_rate: 1 }, delivery_mode: 'BALANCED', language: 'AUTO' });
  });
  it('retries a brief server error once, then falls back to the Edward male voice', async () => {
    const fetchMock = inworld(new Response('no', { status: 500 }), new Response('no', { status: 500 }), new Response('audio')); vi.stubGlobal('fetch', fetchMock);
    expect((await handleInworldTts(request({ text: 'Hello' }), 'test-only')).status).toBe(200);
    expect(ttsCalls(fetchMock).map(c => c.voice_id)).toEqual(['Conrad', 'Conrad', 'Edward']);
  });
  it('reports running out of credits so the game can switch to its backup voice', async () => {
    const fetchMock = inworld(new Response('no', { status: 402 })); vi.stubGlobal('fetch', fetchMock);
    const res = await handleInworldTts(request({ text: 'Hello' }), 'test-only');
    expect(res.status).toBe(402); expect(ttsCalls(fetchMock)).toHaveLength(1);
  });
  it('never sends a female voice for Crane by default', async () => {
    const fetchMock = inworld(new Response('audio')); vi.stubGlobal('fetch', fetchMock);
    await handleInworldTts(request({ text: 'Hello' }), 'test-only');
    expect(ttsCalls(fetchMock)[0]?.voice_id).not.toBe('Sarah');
  });
  it('rejects cross-origin requests before calling Inworld', async () => {
    const req = request({ text: 'Hello' }); req.headers.set('Origin', 'https://other.example');
    expect((await handleInworldTts(req, 'test-only')).status).toBe(403);
  });
});