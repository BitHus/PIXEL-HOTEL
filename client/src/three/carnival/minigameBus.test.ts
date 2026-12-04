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
