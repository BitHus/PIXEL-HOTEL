// DOLL HEIGHTS: markers, tags, tap aims and pose offsets follow the chosen proportions (not the old 1.4 cell figure).
import { describe, expect, it } from 'vitest';
import { roleLook } from '../roles3d.ts';
import { blockyFigureOf } from './figure.ts';
import { chestAt, figureHeights, floatAbove, headMidAt, headTopAt, lieHip, MARKER_LIFT, sitHipLift } from './heights.ts';
import { DOLLS, VARIANTS, type Proportions } from './proportions.ts';
import { DEFAULT_SEAT_Y } from './seatDefaults.ts';

const ALL: [string, Proportions][] = [['off', VARIANTS.B], ['A', DOLLS.A], ['B', DOLLS.B], ['C', DOLLS.C], ['D', DOLLS.D]];
const bareTop = (P: Proportions): number => {
  const g = blockyFigureOf({ ...roleLook('waiter'), hat: undefined, outer: undefined, hairStyle: 'buzz' }, P).geo;
  g.computeBoundingBox();
  return g.boundingBox!.max.y;
};

describe('doll heights', () => {
  it.each(ALL)('%s: the head top matches the built figure, the float point clears the tallest hat', (_n, P) => {
    const top = headTopAt(P, P.hipY);
    // A buzz cut adds only a thin cap over the head box.
    expect(bareTop(P) - top).toBeGreaterThanOrEqual(-0.01);
    expect(bareTop(P) - top).toBeLessThan(0.06);
    let hatTop = 0;
    for (const hat of ['cook_cap', 'wool_cap', 'straw_hat', 'knight_helm', 'gold_crown', 'feather_cap'] as const) {
      const g = blockyFigureOf({ ...roleLook('waiter'), hat, outer: undefined }, P).geo;
      g.computeBoundingBox();
      hatTop = Math.max(hatTop, g.boundingBox!.max.y);
    }
    expect(floatAbove(top, P)).toBeGreaterThan(hatTop - 0.08);
    expect(floatAbove(top, P) - top).toBeLessThan(0.6);
  });

  it.each(ALL)('%s: seated heights are the standing ones lifted by the seat, aims are ordered inside the pick box', (_n, P) => {
    const H = figureHeights(P);
    const lift = DEFAULT_SEAT_Y + sitHipLift(P) - P.hipY;
    expect(H.topSeated - H.top).toBeCloseTo(lift, 6);
    expect(H.headSeated - H.head).toBeCloseTo(lift, 6);
    expect(H.chest).toBeLessThan(H.head);
    expect(H.head).toBeLessThan(H.top);
    expect(H.aim[H.aim.length - 1]).toBeCloseTo(H.floatSeated + MARKER_LIFT, 6);
    for (const y of H.aim) expect(y).toBeLessThan(H.pickTop);
    expect(chestAt(P, P.hipY)).toBe(H.chest);
    expect(headMidAt(P, P.hipY)).toBe(H.head);
  });

  it('dolls float markers lower than the old body (the 1.4 cell numbers are gone)', () => {
    const old = figureHeights(VARIANTS.B);
    for (const v of ['A', 'C', 'D'] as const) {
      const H = figureHeights(DOLLS[v]);
      expect(H.top).toBeLessThan(old.top - 0.07);
      expect(H.floatSeated).toBeLessThan(2.3);
      expect(H.pickTop).toBeLessThan(2.4);
    }
    // The old body keeps about its old sit lift (0.07) and lie offsets (0.17 up, 0.26 along).
    expect(sitHipLift(VARIANTS.B)).toBeCloseTo(0.07, 1);
    expect(lieHip(VARIANTS.B).lift).toBeCloseTo(0.17, 2);
    expect(lieHip(VARIANTS.B).z).toBeCloseTo(0.26, 2);
  });

  it.each(ALL)('%s: lying, the hips centre the body on the bed and the head sinks at most halfway into the pillow', (_n, P) => {
    const L = lieHip(P);
    expect(L.lift).toBeGreaterThanOrEqual(P.torsoD / 2);
    expect(L.lift).toBeLessThanOrEqual(Math.max(P.torsoD, P.headD) / 2 + 0.03);
    // Feet at +hipY, head top at -(torso + head) along the bed: the middle lands near the bed spot.
    const mid = (P.hipY - (P.torsoH + P.headH)) / 2 + L.z;
    expect(Math.abs(mid)).toBeLessThan(0.05);
  });
});
