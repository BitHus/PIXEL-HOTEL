import { describe, expect, it } from 'vitest';
import { canOcclude, FADE_HOLD_GROW, FADE_SCAN_MOVE, fadeKept, fadeScanDue, fadeWanted, fadeWantedParts, prepTableHidesBody, occludesAvatar, occluderBoxes, OCCLUDE_MIN_SPAN, type Box3u } from './occlusion.ts';

const box = (x: number, z: number, h: number): Box3u => ({ minX: x - 0.5, maxX: x + 0.5, minY: 0, maxY: h, minZ: z - 0.5, maxZ: z + 0.5 });
const avatar = { x: 0, z: 0 };
const g = { x: 0, z: 1 }; // camera on the +z side

it('fades a broad prep top directly in front of the player but leaves a clear aisle and small props alone', () => {
  const top = { ...box(0, 1, 0.96), minX: -1, maxX: 1, minY: 0.85 };
  expect(prepTableHidesBody(false, [top], avatar, g)).toBe(true);
  expect(prepTableHidesBody(false, [top], avatar, { x: 0, z: -1 })).toBe(false);
  expect(prepTableHidesBody(false, [top], { x: 0, z: -2 }, g)).toBe(false);
  expect(prepTableHidesBody(false, [{ ...top, maxX: 0.1, minX: -0.1, minZ: 0.6 }], avatar, g)).toBe(false);
});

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

describe('occluder parts (TABLE FADE FIX 4 Dec)', () => {
  // The tavern table (2 x 1): top 0.82 (below the chest), a 0.33-wide candle flame up to 1.42 in the middle.
  const top: Box3u = { minX: -0.98, maxX: 0.98, minY: 0, maxY: 0.82, minZ: -0.47, maxZ: 0.47 };
  const flame: Box3u = { minX: -0.165, maxX: 0.165, minY: 1.05, maxY: 1.42, minZ: -0.165, maxZ: 0.165 };
  const whole: Box3u = { ...top, maxY: 1.42 };
  it('a part below the chest or narrower than OCCLUDE_MIN_SPAN never hides the avatar; a wide tall part does', () => {
    expect(canOcclude(top)).toBe(false);
    expect(canOcclude(flame)).toBe(false);
    expect(canOcclude({ ...flame, maxX: flame.minX + OCCLUDE_MIN_SPAN })).toBe(true);
    expect(occluderBoxes([top, flame])).toEqual([]);
  });
  it('the table seen past its end: the old whole box faded it at many turns, its parts never do', () => {
    let wholeHits = 0;
    let partHits = 0;
    const parts = occluderBoxes([top, flame]);
    for (const at of [{ x: 0, z: -0.9 }, { x: 1.3, z: 0 }, { x: -1.2, z: -0.7 }, { x: 0.6, z: 0.8 }]) {
      for (let deg = 0; deg < 360; deg += 5) {
        const r = (deg * Math.PI) / 180;
        const dir = { x: Math.sin(r), z: Math.cos(r) };
        if (fadeWanted(false, whole, at, dir)) wholeHits++;
        if (fadeWantedParts(false, parts, at, dir)) partHits++;
      }
    }
    expect(wholeHits).toBeGreaterThan(10); // the bug: see-through at many camera turns
    expect(partHits).toBe(0);
  });
  it('a wardrobe-like wide tall part still fades in front of the avatar', () => {
    expect(fadeWantedParts(false, occluderBoxes([box(0, 1.5, 2)]), avatar, g)).toBe(true);
  });
});
