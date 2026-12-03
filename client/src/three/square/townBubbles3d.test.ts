import { TOWN_LINES } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { BUBBLE_LINE_CHARS, wrapBubble } from './townBubbles3d.ts';

describe('town bubble wrap', () => {
  it('keeps every word, in order, lines within the width', () => {
    expect(wrapBubble('Hello there!')).toEqual(['Hello there!']);
    expect(wrapBubble('a b', 1)).toEqual(['a', 'b']);
    expect(wrapBubble('')).toEqual([]);
  });

  it('every town line fits in at most 3 lines', () => {
    const all = [...TOWN_LINES.idle, ...TOWN_LINES.pairs.flat(), ...Object.values(TOWN_LINES.barks).flat()];
    for (const l of all) {
      const w = wrapBubble(l);
      expect(w.join(' '), l).toBe(l.split(/\s+/).join(' '));
      expect(w.length, l).toBeLessThanOrEqual(3);
      for (const x of w) expect(x.length, l).toBeLessThanOrEqual(BUBBLE_LINE_CHARS);
    }
  });
});
