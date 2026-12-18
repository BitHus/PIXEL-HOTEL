import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { WEIGH_IN_MARKS } from './config.ts';
import { weekStartMs } from './cravings.ts';
import { BASE_CATCH_TYPES, getCatchType } from './fish.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { MaterialId } from './types.ts';
import { WEIGH_IN_POOL, markCm, weighInCatch, weighInTarget, weighInView } from './weighIn.ts';

const WEEK = 7 * 86_400_000;
const W = 2900;
const T0 = weekStartMs(W) + 3_600_000;

function fresh(at = T0): GameState {
  return createNewPlayer(undefined, at - 1);
}

describe('F-C weekly weigh-in: the target', () => {
  it('the pool is lake fish (no place-only ones) of rank common or rare', () => {
    expect(WEIGH_IN_POOL.length).toBeGreaterThanOrEqual(5);
    for (const f of WEIGH_IN_POOL) {
      expect(BASE_CATCH_TYPES).toContain(f);
      expect(f.kind).toBe('fish');
      expect(['common', 'rare']).toContain(f.rank);
    }
  });

  it('never the same fish two weeks running, and every fish once a cycle', () => {
    const n = WEIGH_IN_POOL.length;
    fc.assert(fc.property(fc.integer({ min: -5000, max: 50_000 }), (w) => weighInTarget(w).id !== weighInTarget(w + 1).id));
    const seen = new Set<string>();
    for (let w = W; w < W + n; w++) seen.add(weighInTarget(w).id);
    expect(seen.size).toBe(n);
  });

  it('the same for everyone: it depends only on the week', () => {
    expect(weighInView(fresh().player.seen, T0)!.targetId).toBe(weighInTarget(W).id);
    expect(weighInView({}, weekStartMs(W) + WEEK - 1)!.targetId).toBe(weighInTarget(W).id);
    expect(weighInView({}, T0 + WEEK)!.targetId).toBe(weighInTarget(W + 1).id);
  });

  it('marks rise and stay inside the size range', () => {
    for (const f of WEIGH_IN_POOL) {
      const cms = WEIGH_IN_MARKS.map((m) => markCm(f, m.share));
      for (let i = 1; i < cms.length; i++) expect(cms[i]!).toBeGreaterThan(cms[i - 1]!);
      for (const cm of cms) {
        expect(cm).toBeGreaterThan(f.minCm!);
        expect(cm).toBeLessThanOrEqual(f.maxCm!);
      }
    }
  });
});

describe('F-C weekly weigh-in: landing the fish', () => {
  const target = weighInTarget(W);

  it('another fish does nothing', () => {
    const other = WEIGH_IN_POOL.find((f) => f.id !== target.id)!;
    expect(weighInCatch(fresh(), other.id, other.maxCm!, T0)).toBeNull();
    expect(weighInCatch(fresh(), target.id, null, T0)).toBeNull();
  });

  it('a small one is weighed in (best of the week) but pays nothing', () => {
    const s = fresh();
    const r = weighInCatch(s, target.id, target.minCm!, T0)!;
    expect(r.best).toBe(true);
    expect(r.marks).toEqual([]);
    expect(r.state.ledger.length).toBe(s.ledger.length);
    expect(r.view.bestCm).toBe(target.minCm);
    expect(r.view.next?.id).toBe('bronze');
  });

  it('the biggest pays every mark once, items only (never gems or gold), then nothing more this week', () => {
    const s = fresh();
    const r = weighInCatch(s, target.id, target.maxCm!, T0)!;
    expect(r.marks.map((m) => m.id)).toEqual(['bronze', 'silver', 'gold']);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.ledger.length).toBe(s.ledger.length + 1);
    for (const m of WEIGH_IN_MARKS) {
      for (const [id, n] of Object.entries(m.materials ?? {})) expect((r.state.player.materials[id as MaterialId] ?? 0) - (s.player.materials[id as MaterialId] ?? 0)).toBe(n);
      if (m.furniture) expect(r.state.items.filter((it) => it.typeId === m.furniture && it.roomId === null).length - s.items.filter((it) => it.typeId === m.furniture && it.roomId === null).length).toBe(1);
    }
    expect(r.view.next).toBeNull();
    const again = weighInCatch(r.state, target.id, target.maxCm!, T0 + 1000)!;
    expect(again.marks).toEqual([]);
    expect(again.best).toBe(false);
    expect(again.state.ledger.length).toBe(r.state.ledger.length);
  });

  it('marks are paid as they are passed: bronze first, the rest by a bigger one later', () => {
    let s = fresh();
    const bronze = markCm(target, WEIGH_IN_MARKS[0]!.share);
    const r1 = weighInCatch(s, target.id, bronze, T0)!;
    expect(r1.marks.map((m) => m.id)).toEqual(['bronze']);
    s = r1.state;
    const r2 = weighInCatch(s, target.id, bronze - 1, T0 + 10)!;
    expect(r2.best).toBe(false);
    expect(r2.marks).toEqual([]);
    const r3 = weighInCatch(r2.state, target.id, target.maxCm!, T0 + 20)!;
    expect(r3.marks.map((m) => m.id)).toEqual(['silver', 'gold']);
    expect(r3.view.bestCm).toBe(target.maxCm);
  });

  it('a new week starts over with a new fish', () => {
    const r = weighInCatch(fresh(), target.id, target.maxCm!, T0)!;
    const v = weighInView(r.state.player.seen, T0 + WEEK)!;
    expect(v.targetId).not.toBe(target.id);
    expect(v.bestCm).toBe(0);
    expect(v.marks.every((m) => !m.reached)).toBe(true);
    const nextFish = getCatchType(v.targetId);
    expect(weighInCatch(r.state, nextFish.id, nextFish.maxCm!, T0 + WEEK)!.marks.length).toBe(3);
  });

  it('prize texts name real items; a week of prizes stays small (under 100 value: a sink-free trickle, no gems)', () => {
    let value = 0;
    for (const m of WEIGH_IN_MARKS) {
      for (const [id, n] of Object.entries(m.materials ?? {})) value += getMaterialType(id as MaterialId).baseValue * n;
      if (m.furniture) value += getFurnitureType(m.furniture).baseValue;
    }
    expect(value).toBeLessThan(100);
    expect(weighInView({}, T0)!.marks.map((m) => m.prize).every((p) => p.length > 0)).toBe(true);
  });
});
