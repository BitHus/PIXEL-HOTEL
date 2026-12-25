import { describe, expect, it } from 'vitest';
import { onMinigame, reportMinigame } from './minigameBus.ts';

describe('minigame bus', () => {
  it('tells every listener, stops after off, and survives a throwing listener', () => {
    const seen: string[] = [];
    const offBad = onMinigame(() => {
      throw new Error('x');
    });
    const off = onMinigame((g, s) => seen.push(`${g}:${s}`));
    reportMinigame('mug_tower', 9);
    off();
    offBad();
    reportMinigame('bowling', 20);
    expect(seen).toEqual(['mug_tower:9']);
  });
  it('nobody listening = nothing happens', () => {
    expect(() => reportMinigame('darts', 150)).not.toThrow();
  });
});

describe('one ticket is one round', () => {
  it('no restart while a paid round is played, then only with a ticket, and never a free one behind a refusal', async () => {
    const { againButton, mayRestart, offerPaidAgain, PAID_AGAIN_LABEL, setPaidRound } = await import('./minigameBus.ts');
    const b = { hidden: false, textContent: '' } as HTMLButtonElement;
    let n = 0;
    expect(mayRestart('mug_tower', true)).toBe(true); // the tavern
    setPaidRound('mug_tower');
    expect(mayRestart('mug_tower', false)).toBe(true); // the round's own first start
    expect(mayRestart('mug_tower', true)).toBe(false);
    againButton(b, 'mug_tower', 'Play again', true);
    expect(b.hidden).toBe(true);
    expect(mayRestart('bowling', true)).toBe(true);
    setPaidRound(null);
    offerPaidAgain('mug_tower', () => n++);
    againButton(b, 'mug_tower', 'Play again', true);
    expect([b.hidden, b.textContent]).toEqual([false, PAID_AGAIN_LABEL]);
    expect(mayRestart('mug_tower', true)).toBe(false);
    expect(mayRestart('mug_tower', false)).toBe(false); // refused (no ticket) and pressed again: still a ticket
    expect(n).toBe(2);
    offerPaidAgain('mug_tower', null); // the panel closed
    againButton(b, 'mug_tower', 'Play again', true);
    expect([b.hidden, b.textContent, mayRestart('mug_tower', true), n]).toEqual([false, 'Play again', true, 2]);
  });
});

describe('minigame openers', () => {
  it('opens a registered game and says no for an unknown one', async () => {
    const { hasMinigame, openMinigame, registerMinigame } = await import('./minigameBus.ts');
    let n = 0;
    expect(hasMinigame('bowling')).toBe(false);
    expect(openMinigame('bowling')).toBe(false);
    registerMinigame('bowling', () => n++);
    expect(hasMinigame('bowling')).toBe(true);
    expect(openMinigame('bowling')).toBe(true);
    expect(n).toBe(1);
  });
});
