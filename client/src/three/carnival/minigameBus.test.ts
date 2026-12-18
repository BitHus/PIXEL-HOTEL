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

describe('the next paid round', () => {
  it('a restart goes to the carnival only while it offers the next round', async () => {
    const { againLabel, offerPaidAgain, paidAgain, PAID_AGAIN_LABEL } = await import('./minigameBus.ts');
    let n = 0;
    expect(againLabel('mug_tower', 'Play again')).toBe('Play again');
    expect(paidAgain('mug_tower')).toBe(false); // free practice in the tavern
    offerPaidAgain('mug_tower', () => n++);
    expect(againLabel('mug_tower', 'Play again')).toBe(PAID_AGAIN_LABEL);
    expect(againLabel('bowling', 'New game')).toBe('New game');
    expect(paidAgain('mug_tower')).toBe(true);
    expect(n).toBe(1);
    expect(paidAgain('mug_tower')).toBe(false); // taken once: a second press waits for the next offer
    offerPaidAgain('darts', () => n++);
    offerPaidAgain('darts', null);
    expect(paidAgain('darts')).toBe(false);
    expect(n).toBe(1);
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
