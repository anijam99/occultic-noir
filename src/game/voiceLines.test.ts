import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { scriptedVoiceLines, DEFAULT_VOICE } from './voiceLines';
import { INTRO, objects } from './story';
import { PITCH_LINES, NARRATOR_VOICE } from './pitch';
import { CHARACTERS } from './characters';
import { voiceFileHash, voiceFileHashAsync } from '@/lib/voiceHash';
import { pickVoice } from '@/lib/inworldEndpoint';
import { chooseBrowserVoice } from '@/lib/inworldTts';

describe('pre-generated voice lines', () => {
  const lines = scriptedVoiceLines();
  it('covers the wake-up, every object, the callers and the pitch narration, without duplicates', () => {
    const has = (text: string, voice = DEFAULT_VOICE) => lines.some(l => l.text === text && l.voiceId === voice);
    expect(has(INTRO[0]!)).toBe(true); expect(has(objects['chair']!.lines[0]!)).toBe(true);
    expect(has(CHARACTERS.odessa.greeting!, CHARACTERS.odessa.voiceId)).toBe(true);
    expect(has(PITCH_LINES.find(l => l.who === 'narrator')!.text, NARRATOR_VOICE)).toBe(true);
    expect(new Set(lines.map(l => `${l.voiceId}|${l.text}`)).size).toBe(lines.length);
  });
  it('the game and the generator name files the same way', async () => {
    expect(await voiceFileHashAsync('Hello', 'Conrad')).toBe(voiceFileHash('Hello', 'Conrad', createHash));
    expect(voiceFileHash('Hello', 'Conrad', createHash)).not.toBe(voiceFileHash('Hello', 'Ashley', createHash));
  });
});

describe('voice fallbacks', () => {
  it('keeps a voice Inworld has, and swaps a missing one for the same gender', () => {
    const list = [{ id: 'Conrad', gender: 'male' }, { id: 'Julia', gender: 'female' }, { id: 'Mark', gender: 'male' }];
    expect(pickVoice('Conrad', list)).toBe('Conrad'); expect(pickVoice('Ashley', list)).toBe('Julia');
    expect(['Conrad', 'Mark']).toContain(pickVoice('Dennis', list)); expect(pickVoice('Ashley', null)).toBe('Ashley');
  });
  it('the browser backup voice matches each character’s gender', () => {
    const voices = [{ name: 'Daniel' }, { name: 'Samantha' }, { name: 'Fred' }];
    expect(chooseBrowserVoice(voices, 'Ashley')?.name).toBe('Samantha');
    expect(['Daniel', 'Fred']).toContain(chooseBrowserVoice(voices, 'Conrad')?.name);
    expect(chooseBrowserVoice([], 'Conrad')).toBeUndefined();
  });
});
