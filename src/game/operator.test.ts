import { describe, expect, it } from 'vitest';
import { OPERATOR, OPERATOR_VOICE, heardCallee } from './operator';
import { scriptedVoiceLines } from './voiceLines';
import { CHARACTERS, CALLERS } from './characters';

describe('call by voice', () => {
  it('understands names, roles, places and the last digits of a number', () => {
    expect(heardCallee('Operator, get me Odessa')).toBe('odessa');
    expect(heardCallee('call Samuel please')).toBe('samuel');
    expect(heardCallee('put me through to the Velvet Coffin')).toBe('lucien');
    expect(heardCallee('the witch on Bleecker Street')).toBe('odessa');
    const n = CHARACTERS.samuel.phone!.replace(/\D/g, '').slice(-4);
    expect(heardCallee(`number ${n.split('').join(' ')}`)).toBe('samuel');
    expect(heardCallee('hello?')).toBeNull(); expect(heardCallee('Odessa or Lark')).toBeNull();
  });
  it('the operator’s lines are queued for npm run voices', () => {
    const q = scriptedVoiceLines();
    for (const t of [OPERATOR.greet, OPERATOR.unclear, ...CALLERS.map(OPERATOR.connecting)]) expect(q.some(l => l.text === t && l.voiceId === OPERATOR_VOICE), t).toBe(true);
  });
});
