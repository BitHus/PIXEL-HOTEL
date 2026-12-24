import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FARM_ORDER, FARM_ORDER_GIFTS } from './config.ts';
import { weekIndexOf, weekStartMs } from './cravings.ts';
import { FARM_BOX_POOL, farmBoxOf, farmBoxView, farmBoxesDone, handInFarmBox } from './farmOrders.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { CROP_TYPES } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { MaterialId } from './types.ts';

const WEEK = 7 * 86_400_000;
const T0 = weekStartMs(2900) + 3_600_000;

/** A save whose tavern is at renown rank 1 (the board's rank) with every box crop in the bag. */
function ready(at = T0, renown = 150): GameState {
  const s = createNewPlayer(undefined, at - 1);
  const materials: Partial<Record<MaterialId, number>> = {};
  for (const c of FARM_BOX_POOL) materials[c.id as MaterialId] = 50;
  const paid = applyChange(s, { reason: 'debug', materials }, at)!;
  return { ...paid, tavern: { ...paid.tavern, renown } };
}

describe('FV13 the crop box: what it asks', () => {
  it('the pool is the plain crops whose seeds the Seed Barrow sells (a new save can grow them all: not a crop of a later chapter, wheat)', () => {
    expect(FARM_BOX_POOL.length).toBeGreaterThanOrEqual(FARM_ORDER.crops);
    for (const c of FARM_BOX_POOL) {
      expect(c.spliceOnly, c.id).toBeFalsy();
      expect(c.seedPrice, c.id).not.toBeNull();
    }
    expect(FARM_BOX_POOL.map((c) => c.id)).toEqual(CROP_TYPES.filter((c) => !c.spliceOnly && c.seedPrice !== null && !c.stage).map((c) => c.id));
  });

  it('property: every week asks FARM_ORDER.crops different crops, FARM_ORDER.qty each, pays the dearest asked seed; the same week = the same box', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100_000 }), (week) => {
        const b = farmBoxOf(week);
        const ids = Object.keys(b.ask);
        expect(ids.length).toBe(FARM_ORDER.crops);
        for (const id of ids) {
          expect(b.ask[id]).toBe(FARM_ORDER.qty);
          expect(FARM_BOX_POOL.some((c) => c.id === id)).toBe(true);
        }
        const asked = FARM_BOX_POOL.filter((c) => ids.includes(c.id));
        const dearest = Math.max(...asked.map((c) => c.seedValue));
        expect(asked.some((c) => c.seed === b.seed && c.seedValue === dearest)).toBe(true);
        expect(b.seeds).toBe(FARM_ORDER.seedsPaid);
        expect(b.renown).toBe(FARM_ORDER.renown);
        expect(farmBoxOf(week)).toEqual(b);
      }),
    );
  });

  it('the box changes over the weeks (not one fixed box)', () => {
    const boxes = new Set(Array.from({ length: 12 }, (_, i) => Object.keys(farmBoxOf(2900 + i).ask).sort().join('+')));
    expect(boxes.size).toBeGreaterThan(3);
  });

  it('the gifts are real farm decor pieces, each once, never sold for coins at a hand-in', () => {
    expect(new Set(FARM_ORDER_GIFTS).size).toBe(FARM_ORDER_GIFTS.length);
    for (const id of FARM_ORDER_GIFTS) expect(() => getFurnitureType(id)).not.toThrow();
  });
});

describe('FV13 the crop box: handing it in', () => {
  it('closed below renown rank 1: no view, refused', () => {
    const s = ready(T0, 0);
    expect(farmBoxView(s, T0)).toBeNull();
    expect(handInFarmBox(s, T0)).toEqual({ refused: 'closed' });
  });

  it('a hand-in takes the crops, gives the seeds, renown and the first gift; NO gems; once a week', () => {
    const s = ready();
    const box = farmBoxOf(weekIndexOf(T0));
    const v = farmBoxView(s, T0)!;
    expect(v.canHandIn).toBe(true);
    expect(v.done).toBe(false);
    expect(v.giftId).toBe(FARM_ORDER_GIFTS[0]);
    const r = handInFarmBox(s, T0);
    if ('refused' in r) throw new Error(r.refused);
    const p = r.state.player;
    for (const [id, n] of Object.entries(box.ask)) expect(p.materials[id as MaterialId]).toBe(50 - n);
    expect(p.materials[box.seed as MaterialId] ?? 0).toBe((s.player.materials[box.seed as MaterialId] ?? 0) + FARM_ORDER.seedsPaid);
    expect(p.wallet).toEqual(s.player.wallet);
    expect(r.state.tavern.renown).toBe(150 + FARM_ORDER.renown);
    expect(r.state.items.filter((f) => f.typeId === FARM_ORDER_GIFTS[0] && f.roomId === null).length).toBe(s.items.filter((f) => f.typeId === FARM_ORDER_GIFTS[0]).length + 1);
    expect(r.state.ledger.at(-1)?.reason).toBe('renown');
    expect(r.gift).toBe(FARM_ORDER_GIFTS[0]);
    expect(farmBoxesDone(p.seen)).toBe(1);
    // the same week: done
    expect(handInFarmBox(r.state, T0 + 3_600_000)).toEqual({ refused: 'done' });
    expect(farmBoxView(r.state, T0)!.done).toBe(true);
    // the next week: a new box, the next gift
    const t1 = T0 + WEEK;
    const v1 = farmBoxView(r.state, t1)!;
    expect(v1.done).toBe(false);
    expect(v1.giftId).toBe(FARM_ORDER_GIFTS[1]);
    const r1 = handInFarmBox(r.state, t1);
    if ('refused' in r1) throw new Error(r1.refused);
    expect(r1.gift).toBe(FARM_ORDER_GIFTS[1]);
  });

  it('short of a crop: refused, nothing changes', () => {
    const s = ready();
    const box = farmBoxOf(weekIndexOf(T0));
    const id = Object.keys(box.ask)[0]! as MaterialId;
    const short = applyChange(s, { reason: 'debug', materials: { [id]: -(50 - FARM_ORDER.qty + 1) } }, T0)!;
    expect(farmBoxView(short, T0)!.canHandIn).toBe(false);
    expect(handInFarmBox(short, T0)).toEqual({ refused: 'short' });
  });

  it('after every gift is given a box still pays seeds and renown, no gift', () => {
    let s = ready();
    for (let i = 0; i < FARM_ORDER_GIFTS.length + 1; i++) {
      const at = T0 + i * WEEK;
      const r = handInFarmBox(s, at);
      if ('refused' in r) throw new Error(`${i}: ${r.refused}`);
      expect(r.gift).toBe(FARM_ORDER_GIFTS[i] ?? null);
      s = r.state;
    }
    expect(farmBoxView(s, T0 + 20 * WEEK)!.giftId).toBeNull();
  });

  it('a clock moved back never opens an earlier week again', () => {
    const s = ready();
    const r = handInFarmBox(s, T0 + 2 * WEEK);
    if ('refused' in r) throw new Error(r.refused);
    expect(handInFarmBox(r.state, T0)).toEqual({ refused: 'done' });
    expect(farmBoxView(r.state, T0)!.done).toBe(true);
  });

  it('property: the wallet (gems, gold) never changes over any run of weekly hand-ins (farm payoffs never raise gems per hour)', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 8 }), (steps) => {
        let s = ready();
        let at = T0;
        for (const w of steps) {
          at += w * WEEK + 60_000;
          const r = handInFarmBox(s, at);
          if (!('refused' in r)) s = r.state;
          expect(s.player.wallet).toEqual(ready().player.wallet);
        }
      }),
      { numRuns: 30 },
    );
  });
});
