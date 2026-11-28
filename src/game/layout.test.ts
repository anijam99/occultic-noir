import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The bottom-of-screen panels share one column so they can never overlap (checked in a browser at 1024x576 to 1920x1080). */
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const game = read('src/game/Game.tsx'), css = read('src/styles.css'), panels = read('src/game/VoicePanels.tsx');

describe('bottom stack layout', () => {
  const stack = game.slice(game.indexOf('<div className="bottom-stack">'), game.indexOf('<div className={`toast-stack'));
  it('holds the YOU line, call panel, subtitle, dialogue box, typing box and voice panel', () => {
    for (const part of ['<PlayerLine text={lastYou}/>', 'className="call-panel"', 'subtitle-line', 'className="dialogue-panel" onClick', 'type-floating', '<VoiceModule '])
      expect(stack, part).toContain(part);
    expect(game.split('<VoiceModule ').length).toBe(2);
    expect(game.split('<PlayerLine text={lastYou}/>').length).toBe(3);
  });
  it('lays them out in a flex column and undoes their old absolute positions', () => {
    expect(css).toMatch(/\.bottom-stack \{ position: absolute;[^}]*display: flex; flex-direction: column;/);
    expect(css).toMatch(/\.game-shell \.bottom-stack > :is\(\.dialogue-panel, \.voice-module, \.player-line, \.type-floating, \.call-panel\) \{ position: relative; inset: auto; transform: none;/);
  });
  it('shrinks the voice panel to a mic pill while a dialogue box or subtitle is up', () => {
    expect(stack).toMatch(/<VoiceModule compact=\{mode==='dialogue'\|\|\(!!subtitle&&voice\.state!=='listening'\)\}/);
    expect(panels).toMatch(/voice-module state-\$\{display\}\$\{compact \? ' compact' : ''\}/);
    expect(css).toMatch(/\.voice-module\.compact :is\(\.voice-key, \.voice-line, \.voice-live, \.voice-warn\) \{ display: none; \}/);
  });
  it('centre prompts stay clear of the stack', () => {
    expect(game).toMatch(/const showLookHint=mode==='explore'&&canLock&&!locked&&!typing&&!target&&!subtitle&&!lastYou;/);
    expect(game).toMatch(/!touch&&!subtitle&&!lastYou&&!typing&&!showLookHint&&<div className="key-prompts"/);
  });
});
