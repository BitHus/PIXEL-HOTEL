import { describe, expect, it } from 'vitest';
import { FISH_TICK_MS } from '@pixel-hotel/shared';
import { createReelTrack } from './fishReel.ts';

const look = (x: number) => ({ fishPos: x, boxPos: x / 2, boxSize: 26, fill: x, tension: 0 });

describe('the reel between two ticks', () => {
  it.each([[16.7], [31], [7], [70]])('frames of %s ms: a steady fish moves the same amount every ms, never back, never still', (frame) => {
    const track = createReelTrack();
    let tick = 0;
    track.push(0, look(0));
    let was: number | null = null;
    for (let now = 0; now < 2000; now += frame) {
      while ((tick + 1) * FISH_TICK_MS <= now) track.push(++tick * FISH_TICK_MS, look(tick * 2));
      const x = track.at(now)!.fishPos;
      if (was !== null && now > FISH_TICK_MS * 3) expect(x - was).toBeCloseTo((frame / FISH_TICK_MS) * 2, 6);
      was = x;
    }
  });
  it('starts on the first tick and is empty after clear', () => {
    const track = createReelTrack();
    expect(track.at(0)).toBeNull();
    track.push(100, look(5));
    expect(track.at(100)!.fishPos).toBe(5);
    track.clear();
    expect(track.at(100)).toBeNull();
  });
});
