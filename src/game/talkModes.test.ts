import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Players talk by voice; typing reaches the same people through the same route but is only offered with ?typing=1 (testing). */
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const game = read('src/game/Game.tsx'), panels = read('src/game/VoicePanels.tsx'), hook = read('src/hooks/useCraneVoice.ts'), endpoint = read('src/lib/craneTalkEndpoint.ts');

describe('voice first, typing for testing only', () => {
  it('the server accepts a recording or typed text, and skips speech recognition for text', () => {
    expect(endpoint).toMatch(/text: z\.string\(\)\.max\(MAX_QUESTION_CHARS\)\.optional\(\)/);
    expect(endpoint).toMatch(/if \(!body\.audio && !body\.text\?\.trim\(\)\)/);
    expect(endpoint).toMatch(/if \(body\.audio && !question\)/);
  });
  it('the client can send typed text to Elias, a caller, the spell and the accusation', () => {
    expect(hook).toMatch(/const sendText = useCallback/);
    expect(game).toMatch(/voice\.sendText\(text,focus,spell\?'spell':'talk'\)/);
    expect(game).toMatch(/voice\.sendText\(t,null,'talk',caller\)/);
    expect(game).toMatch(/onAccuseHeard\(t\.trim\(\)\)/);
  });
  it('typing (T key, type bars, Type instead) only exists behind ?typing=1', () => {
    expect(game).toMatch(/const TYPING=.*has\('typing'\)/);
    expect(game).toMatch(/TYPING&&e\.code==='KeyT'&&!e\.repeat&&m==='explore'\)\{e\.preventDefault\(\);openTyping\(\)/);
    expect(game).toMatch(/onType=\{TYPING\?/);
    expect(game.match(/<TypeBar /g)?.length).toBe(game.match(/TYPING&&(!ringing&&|mode==='explore'&&typing&&)?<TypeBar /g)?.length);
    expect(game).not.toMatch(/TALK OR TYPE|or type your|\(or type\)/);
    expect(panels).toMatch(/typing && <><span className="voice-or">or<\/span>/);
  });
  it('the microphone panels can still offer typing when the flag is on', () => {
    expect(panels).toMatch(/Type instead/); expect(panels).toMatch(/I’d rather type/);
  });
  it('objects carry no visible highlight boxes any more', () => {
    const scene = read('src/game/Scene.tsx');
    expect(scene).not.toMatch(/<Outlines|outline-\$\{|pulse-\$\{/);
  });
});

describe('telephone voices', () => {
  const engine = read('src/lib/audioEngine.ts'), tts = read('src/lib/inworldTts.ts');
  it('callers play through a 1930s telephone band with crunch and line crackle; Elias does not', () => {
    expect(engine).toMatch(/low: 320, high: 3200/); expect(engine).toMatch(/createWaveShaper/); expect(engine).toMatch(/export function setPhoneLine/);
    expect(tts).toMatch(/connectVoiceElement\(audio, options\.phone\)/);
    expect(game).toMatch(/phone:callLine\.who!=='elias'/); expect(game).toMatch(/setPhoneLine\(true\)/); expect(game).toMatch(/setPhoneLine\(false\)/);
  });
});
