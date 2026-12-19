import { describe, expect, it } from 'vitest';
import { type Box, TAG_DODGE_GAP_PX, tagDodgeX } from './tagDodge.ts';

const box = (left: number, top: number, w: number, h: number): Box => ({ left, top, right: left + w, bottom: top + h });
const clear = (a: Box, b: Box): boolean => a.right + TAG_DODGE_GAP_PX <= b.left || b.right + TAG_DODGE_GAP_PX <= a.left || a.bottom + TAG_DODGE_GAP_PX <= b.top || b.bottom + TAG_DODGE_GAP_PX <= a.top;

describe('tagDodgeX (a regular name tag keeps clear of the pour gauge)', () => {
  // 412-24-hob: glass 30 x 96 at x 207..237, bottom 488; the tag (line + name) right under it, centred near the glass.
  const glass = box(207, 392, 30, 96);
  const cue = box(120, 356, 205, 30);

  it('does not move a tag that is already clear', () => {
    expect(tagDodgeX(box(40, 500, 120, 34), [glass, cue], 412)).toBe(0);
    expect(tagDodgeX(box(40, 500, 120, 34), [], 412)).toBe(0);
  });

  it('slides a touching tag sideways by the smallest step, clear of the gauge and on screen', () => {
    const tag = box(118, 486, 150, 34); // its top touches the glass bottom
    const dx = tagDodgeX(tag, [glass, cue], 412);
    expect(dx).not.toBeNull();
    expect(dx).not.toBe(0);
    const moved = { ...tag, left: tag.left + dx!, right: tag.right + dx! };
    expect(clear(moved, glass)).toBe(true);
    expect(clear(moved, cue)).toBe(true);
    expect(moved.left).toBeGreaterThanOrEqual(4);
    expect(moved.right).toBeLessThanOrEqual(408);
  });

  it('picks the side that stays on screen near an edge', () => {
    const g = box(10, 392, 30, 96);
    const tag = box(4, 460, 80, 30);
    const dx = tagDodgeX(tag, [g], 360)!;
    expect(dx).toBeGreaterThan(0);
    expect(tag.left + dx).toBe(g.right + TAG_DODGE_GAP_PX);
  });

  it('hides (null) when no sideways step fits', () => {
    const wide = box(0, 392, 360, 96);
    expect(tagDodgeX(box(100, 460, 80, 30), [wide], 360)).toBeNull();
  });

  it('ignores empty rects (a hidden gauge measures 0 x 0)', () => {
    expect(tagDodgeX(box(100, 100, 80, 30), [box(120, 110, 0, 0)], 360)).toBe(0);
  });
});
