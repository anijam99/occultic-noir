import { describe, expect, it } from 'vitest';
import { directSpeech, plainSpeech } from './director';

describe('speech director', () => {
  it('opens with a steering tag that gets stronger with stress, and never changes the words', () => {
    const calm = directSpeech('I was at the vigil.', 'samuel', { stress: 1, trust: 3 });
    const cracking = directSpeech('I was at the vigil… I swear.', 'samuel', { stress: 5, trust: 0 });
    expect(calm).toMatch(/^\[say gently/); expect(cracking).toMatch(/^\[say with a trembling voice[^\]]*\] \[sigh\]/);
    expect(cracking).toContain('<break time="500ms" />');
    expect(plainSpeech(cracking)).toBe('I was at the vigil… I swear.');
  });
  it('lets Lark laugh at his own joke', () => {
    expect(directSpeech('Darling, I have teeth. Look elsewhere.', 'lucien')).toContain('[laugh]');
  });
});
