import { describe, expect, it } from 'vitest';
import { EMOTE_KINDS } from '@pixel-hotel/shared';
import { bubbleMs, emoteLook, PHRASES, reactors, ringLayout, wheelEmotes } from './emotes3dModel.ts';

describe('emote wheel model', () => {
  it('lays n points on a ring, first at the top, spaced evenly', () => {
    const p = ringLayout(4, 100);
    expect(p[0]).toEqual({ x: 0, y: -100 });
    expect(p[1]).toEqual({ x: 100, y: 0 });
    expect(p[2]).toEqual({ x: 0, y: 100 });
    expect(p[3]).toEqual({ x: -100, y: 0 });
    expect(ringLayout(0, 50)).toEqual([]);
  });
  it('offers every emote and each plays something', () => {
    expect(wheelEmotes()).toEqual(EMOTE_KINDS);
    for (const k of EMOTE_KINDS) expect(emoteLook(k).gesture !== null || emoteLook(k).mood === 'sleep').toBe(true);
  });
  it('phrases are short, unique and read at reading pace', () => {
    expect(PHRASES.length).toBeGreaterThanOrEqual(6);
    expect(new Set(PHRASES.map((p) => p.id)).size).toBe(PHRASES.length);
    for (const p of PHRASES) {
      expect(p.text.length).toBeLessThanOrEqual(20);
      expect(bubbleMs(p.text)).toBeGreaterThan(0);
    }
  });
  it('guests answer rarely by day and more at night, never more than nearby', () => {
    expect(reactors(0, true, () => 0.9)).toBe(0);
    expect(reactors(5, false, () => 0.9)).toBe(0);
    expect(reactors(5, false, () => 0.1)).toBe(1);
    expect(reactors(5, true, () => 0.99)).toBe(3);
    expect(reactors(2, true, () => 0.99)).toBe(2);
  });
});
