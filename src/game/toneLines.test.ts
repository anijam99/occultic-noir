import { describe, expect, it } from 'vitest';
import { TONE_LINES } from './toneLines';
import { scriptedVoiceLines } from './voiceLines';
import { CHARACTERS } from './characters';
import { buildMessages } from './craneBrain';

describe('tone of voice in the story', () => {
  it('the tone lines are recorded in the right voices', () => {
    const q = scriptedVoiceLines();
    expect(q.some(l => l.text === TONE_LINES.spellLoud && l.voiceId === CHARACTERS.elias.voiceId)).toBe(true);
    expect(q.some(l => l.text === TONE_LINES.odessaHangUp && l.voiceId === CHARACTERS.odessa.voiceId)).toBe(true);
  });
  it('the brain is told when the player shouts or whispers, and not otherwise', () => {
    const base = { character: 'odessa' as const, question: 'Where were you?', focusId: null, focusDiscussed: false, clues: [], discussed: [], calls: [], room: 'LIVING ROOM', objective: '', history: [] };
    const text = (tone?: 'loud' | 'whisper' | 'calm') => buildMessages({ ...base, ...(tone ? { tone } : {}) }).map(m => m.content).join(' ');
    expect(text('loud')).toMatch(/SHOUTING/); expect(text('whisper')).toMatch(/whispering/); expect(text()).not.toMatch(/SHOUTING|whispering/); expect(text('calm')).not.toMatch(/SHOUTING|whispering/);
  });
});
