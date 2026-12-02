import { describe, expect, it } from 'vitest';
import { FADE_HOLD_GROW, FADE_SCAN_MOVE, fadeKept, fadeScanDue, fadeWanted, occludesAvatar, type Box3u } from './occlusion.ts';

const box = (x: number, z: number, h: number): Box3u => ({ minX: x - 0.5, maxX: x + 0.5, minY: 0, maxY: h, minZ: z - 0.5, maxZ: z + 0.5 });
const avatar = { x: 0, z: 0 };
const g = { x: 0, z: 1 }; // camera on the +z side

describe('occludesAvatar', () => {
  it('a tall piece between avatar and camera hides it', () => expect(occludesAvatar(box(0, 1.5, 2), avatar, g)).toBe(true));
  it('a tall piece behind the avatar does not', () => expect(occludesAvatar(box(0, -1.5, 2), avatar, g)).toBe(false));
  it('a piece beside the avatar does not', () => expect(occludesAvatar(box(3, 1.5, 2), avatar, g)).toBe(false));
  it('a low piece (rug, stool) never hides', () => expect(occludesAvatar(box(0, 1.5, 0.3), avatar, g)).toBe(false));
  it('a mid piece far in front misses the line (it passes over)', () => expect(occludesAvatar(box(0, 6, 1), avatar, g)).toBe(false));
  it('a piece the avatar stands in or on (seat) does not', () => expect(occludesAvatar(box(0, 0, 1), avatar, g)).toBe(false));
  it('works from a diagonal view', () => {
    const d = { x: Math.SQRT1_2, z: Math.SQRT1_2 };
    expect(occludesAvatar(box(1.2, 1.2, 2), avatar, d)).toBe(true);
    expect(occludesAvatar(box(-1.2, 1.2, 2), avatar, d)).toBe(false);
  });
});

describe('fade hysteresis, scan gate and kept pieces (REVIEW 2 DEC M3)', () => {
  // A box whose left edge sits 0.05 units right of the line x = 0 the ray runs along: just missed.
  const edge: Box3u = { minX: 0.05, maxX: 1.05, minY: 0, maxY: 2, minZ: 1, maxZ: 2 };
  it('an edge piece does not start fading, but once faded it stays (no flicker at the border)', () => {
    expect(fadeWanted(false, edge, avatar, g)).toBe(false);
    expect(fadeWanted(true, edge, avatar, g)).toBe(true);
  });
  it('a faded piece clears once the ray misses it by more than the hold margin', () => {
    const far = { ...edge, minX: FADE_HOLD_GROW + 0.05, maxX: 2 };
    expect(fadeWanted(true, far, avatar, g)).toBe(false);
  });
  it('the scan runs at first, then only after a move or a turn', () => {
    const last = { x: Number.NaN, z: Number.NaN, gx: Number.NaN, gz: Number.NaN };
    expect(fadeScanDue(last, avatar, g)).toBe(true);
    const seen = { x: 0, z: 0, gx: 0, gz: 1 };
    expect(fadeScanDue(seen, { x: 0.01, z: 0 }, g)).toBe(false);
    expect(fadeScanDue(seen, { x: FADE_SCAN_MOVE, z: 0 }, g)).toBe(true);
    expect(fadeScanDue(seen, avatar, { x: Math.sin(0.02), z: Math.cos(0.02) })).toBe(true);
  });
  it('bar, register, tap stand and hatch stay solid behind the bar; other pieces and other places still fade', () => {
    for (const t of ['bar', 'register', 'tap_stand', 'serving_hatch']) expect(fadeKept(t, true)).toBe(true);
    expect(fadeKept('bar', false)).toBe(false);
    expect(fadeKept('wardrobe', true)).toBe(false);
  });
  it('the slab test makes no garbage: 10 000 calls keep giving the same answer (scratch state is reset per call)', () => {
    let hits = 0;
    for (let i = 0; i < 10000; i++) if (occludesAvatar(i % 2 ? box(0, 1.5, 2) : box(0, -1.5, 2), avatar, g)) hits++;
    expect(hits).toBe(5000);
  });
});
