// L2e S3 THE BIG CATCH: the daily meter (players + NPC anglers), the 10 minute event, the shared bar, the keepsake once per player.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  BIG_CATCH_DAY_MS, SOLO_REELER, addBigCatchFish, bigCatchBar, bigCatchClaimable, bigCatchDayOf, bigCatchLanded, bigCatchMeter,
  bigCatchOnOf, bigCatchPhase, bigCatchView, claimBigCatchKeepsake, freshBigCatchDay, npcFishAt, npcFishTime, npcOffsetMs, parseBigCatchView,
  pullAllowance, reelBigCatch, settleBigCatch, soloBigCatch, soloBigCatchClaim, soloBigCatchFish, soloBigCatchReel, type BigCatchDay,
} from './bigCatch.ts';
import {
  BIG_CATCH_BAR_FULL, BIG_CATCH_BAR_START, BIG_CATCH_CLAIMED_KEEP, BIG_CATCH_DRAIN_PER_S, BIG_CATCH_ENABLED, BIG_CATCH_EVENT_MS,
  BIG_CATCH_GOAL, BIG_CATCH_KEEPSAKE, BIG_CATCH_MIN_PULLS, BIG_CATCH_NPC_EVERY_MS, BIG_CATCH_NPC_REEL_PER_S, BIG_CATCH_PULL,
  BIG_CATCH_PULLS_PER_S,
} from './config.ts';
import { getMaterialType } from './materials.ts';
import { DEFAULT_NEW_PLAYER, createNewPlayer } from './newPlayer.ts';
import type { MaterialId } from './types.ts';

const DAY = 20_000;
const T0 = DAY * BIG_CATCH_DAY_MS;
const KEEP = BIG_CATCH_KEEPSAKE as MaterialId;

/** A state whose meter filled by players at `at` (the Old One rises then). */
const risen = (at: number): BigCatchDay => addBigCatchFish(undefined, BIG_CATCH_GOAL, at);
/** Pull steadily (one batch a second) from `from` for `secs` seconds as `who`. */
function pullFor(s: BigCatchDay, who: string, from: number, secs: number): BigCatchDay {
  let cur = s;
  for (let i = 1; i <= secs; i++) cur = reelBigCatch(cur, who, BIG_CATCH_PULLS_PER_S, from + i * 1000).state;
  return cur;
}

describe('the numbers', () => {
  it('kill switch off, page switch wins', () => {
    expect(BIG_CATCH_ENABLED).toBe(false);
    expect(bigCatchOnOf('1', false)).toBe(true);
    expect(bigCatchOnOf('0', true)).toBe(false);
    expect(bigCatchOnOf(null, false)).toBe(false);
  });
  it('the NPC anglers never land it alone, one player can (solo)', () => {
    expect(BIG_CATCH_NPC_REEL_PER_S).toBeLessThan(BIG_CATCH_DRAIN_PER_S);
    const perS = BIG_CATCH_PULLS_PER_S * BIG_CATCH_PULL + BIG_CATCH_NPC_REEL_PER_S - BIG_CATCH_DRAIN_PER_S;
    expect(perS).toBeGreaterThan(0);
    expect((BIG_CATCH_BAR_FULL - BIG_CATCH_BAR_START) / perS).toBeLessThan(BIG_CATCH_EVENT_MS / 1000 / 4);
  });
  it('a quiet day fills from the NPC anglers alone', () => {
    expect(npcFishTime(DAY, BIG_CATCH_GOAL)).toBeLessThan(T0 + BIG_CATCH_DAY_MS - BIG_CATCH_EVENT_MS);
  });
  it('the keepsake is a real rare bag item, no money', () => {
    const m = getMaterialType(KEEP);
    expect(m.rank).toBe('rare');
    expect(m.noDrop).toBeFalsy();
  });
});

describe('the meter', () => {
  it('NPC fish come one per interval from the day offset, deterministic', () => {
    expect(npcOffsetMs(DAY)).toBe(npcOffsetMs(DAY));
    expect(npcOffsetMs(DAY)).toBeLessThan(BIG_CATCH_NPC_EVERY_MS);
    const first = npcFishTime(DAY, 1);
    expect(npcFishAt(DAY, first - 1)).toBe(0);
    expect(npcFishAt(DAY, first)).toBe(1);
    expect(npcFishAt(DAY, first + 3 * BIG_CATCH_NPC_EVERY_MS)).toBe(4);
    expect(npcFishAt(DAY, T0 + 10 * BIG_CATCH_DAY_MS)).toBe(BIG_CATCH_GOAL);
  });
  it('player fish add to the NPC fish; a new day starts at 0', () => {
    const at = npcFishTime(DAY, 3);
    const s = addBigCatchFish(addBigCatchFish(undefined, 1, at), 2, at + 1);
    expect(s.fish).toBe(3);
    expect(bigCatchMeter(s, at + 1)).toBe(6);
    const tomorrow = settleBigCatch(s, T0 + BIG_CATCH_DAY_MS + 1);
    expect(tomorrow.day).toBe(DAY + 1);
    expect(tomorrow.fish).toBe(0);
  });
  it('the fish that fills it makes the Old One rise at once', () => {
    const at = T0 + 1000;
    const s = risen(at);
    expect(s.start).toBe(at);
    expect(bigCatchPhase(s, at)).toBe('rising');
    expect(bigCatchBar(s, at)).toBe(BIG_CATCH_BAR_START);
    // more fish still count in the day's total, but the start never moves
    const more = addBigCatchFish(s, 5, at + 10);
    expect(more.fish).toBe(s.fish + 5);
    expect(more.start).toBe(at);
    expect(bigCatchMeter(more, at + 10)).toBe(BIG_CATCH_GOAL);
  });
  it('a meter filled by NPC fish rises at the exact moment it filled', () => {
    const s = settleBigCatch(undefined, T0 + BIG_CATCH_DAY_MS - 1);
    expect(s.start).toBe(npcFishTime(DAY, BIG_CATCH_GOAL));
    const p = addBigCatchFish(undefined, BIG_CATCH_GOAL - 2, T0 + 5);
    expect(settleBigCatch(p, T0 + BIG_CATCH_DAY_MS - 1).start).toBe(npcFishTime(DAY, 2));
  });
  it('bad fish counts add nothing', () => {
    for (const n of [0, -3, Number.NaN, Number.POSITIVE_INFINITY]) expect(addBigCatchFish(undefined, n, T0 + 1).fish).toBe(0);
  });
});

describe('the event and the shared bar', () => {
  const at = T0 + 1000;
  it('ten minutes, then it is gone (nothing lost)', () => {
    const s = risen(at);
    expect(bigCatchPhase(s, at + BIG_CATCH_EVENT_MS - 1)).toBe('rising');
    expect(bigCatchPhase(s, at + BIG_CATCH_EVENT_MS)).toBe('gone');
    expect(reelBigCatch(s, 'a', 5, at + BIG_CATCH_EVENT_MS + 5).took).toBe(0);
  });
  it('the Old One drains the bar while nobody pulls', () => {
    const s = risen(at);
    expect(bigCatchBar(s, at + 2000)).toBeCloseTo(BIG_CATCH_BAR_START - 2 * (BIG_CATCH_DRAIN_PER_S - BIG_CATCH_NPC_REEL_PER_S));
    expect(bigCatchBar(s, at + 60_000)).toBe(0);
  });
  it('one player alone lands it by pulling steadily; several land it sooner', () => {
    const solo = pullFor(risen(at), 'a', at, 60);
    expect(bigCatchPhase(solo, at + 60_000)).toBe('landed');
    let duo = risen(at);
    let secs = 0;
    while (bigCatchPhase(duo, at + secs * 1000) !== 'landed' && secs < 60) {
      secs++;
      duo = reelBigCatch(duo, 'a', 5, at + secs * 1000).state;
      duo = reelBigCatch(duo, 'b', 5, at + secs * 1000).state;
    }
    let one = risen(at);
    let s1 = 0;
    while (bigCatchPhase(one, at + s1 * 1000) !== 'landed' && s1 < 60) {
      s1++;
      one = reelBigCatch(one, 'a', 5, at + s1 * 1000).state;
    }
    expect(secs).toBeLessThan(s1);
  });
  it('pulls past the allowance are dropped (abuse cap)', () => {
    const s = risen(at);
    const r1 = reelBigCatch(s, 'a', 1000, at + 1);
    expect(r1.took).toBe(BIG_CATCH_PULLS_PER_S);
    const r2 = reelBigCatch(r1.state, 'a', 1000, at + 2);
    expect(r2.took).toBe(0);
    expect(pullAllowance(r2.state, 'a', at + 1 + 60_000)).toBe(BIG_CATCH_PULLS_PER_S * 2);
  });
  it('property: the bar stays in 0..full, pulls only grow, one batch never takes more than two seconds of pulls', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.constantFrom('a', 'b', 'c'), fc.integer({ min: -5, max: 50 }), fc.integer({ min: 0, max: 3000 })), { maxLength: 80 }), (steps) => {
        let s = risen(at);
        let t = at;
        for (const [who, n, dt] of steps) {
          t += dt;
          const before = s.reelers[who]?.pulls ?? 0;
          const r = reelBigCatch(s, who, n, t);
          expect(r.took).toBeLessThanOrEqual(BIG_CATCH_PULLS_PER_S * 2);
          s = r.state;
          expect(s.reelers[who]?.pulls ?? 0).toBeGreaterThanOrEqual(before);
          const b = bigCatchBar(s, t);
          expect(b).toBeGreaterThanOrEqual(0);
          expect(b).toBeLessThanOrEqual(BIG_CATCH_BAR_FULL);
        }
      }),
    );
  });
  it('only those who pulled enough may claim, and only once it is landed', () => {
    let s = risen(at);
    s = reelBigCatch(s, 'lurker', BIG_CATCH_MIN_PULLS - 1, at + 1).state;
    expect(bigCatchClaimable(s, 'lurker', at + 2)).toBe(false);
    s = pullFor(s, 'a', at + 1, 60);
    const t = at + 61_001;
    expect(bigCatchPhase(s, t)).toBe('landed');
    expect(bigCatchClaimable(s, 'a', t)).toBe(true);
    expect(bigCatchClaimable(s, 'lurker', t)).toBe(false);
    expect(bigCatchClaimable(s, 'nobody', t)).toBe(false);
    // next day: nothing to claim
    expect(bigCatchClaimable(s, 'a', t + BIG_CATCH_DAY_MS)).toBe(false);
  });
  it('the view and its parser agree; junk is refused', () => {
    const s = pullFor(risen(at), 'a', at, 3);
    const v = bigCatchView(s, 'a', at + 3000);
    expect(v.phase).toBe('rising');
    expect(v.myPulls).toBe(15);
    expect(v.endsAt).toBe(at + BIG_CATCH_EVENT_MS);
    expect(parseBigCatchView(JSON.parse(JSON.stringify(v)))).toEqual(v);
    expect(parseBigCatchView({ ...v, phase: 'boom' })).toBeNull();
    expect(parseBigCatchView(null)).toBeNull();
    expect(parseBigCatchView({ ...v, bar: -1 })).toBeNull();
  });
  it('a filling meter view shows have of goal', () => {
    const v = bigCatchView(freshBigCatchDay(DAY), null, T0);
    expect(v.phase).toBe('filling');
    expect(v.goal).toBe(BIG_CATCH_GOAL);
    expect(bigCatchDayOf(T0 + 5)).toBe(DAY);
  });
});

describe('the keepsake (save side, ledger)', () => {
  const fresh = () => createNewPlayer(DEFAULT_NEW_PLAYER, 0);
  it('the first landing gives the keepsake once; later landings only count; a day claims once', () => {
    const s0 = fresh();
    const r1 = claimBigCatchKeepsake(s0, DAY, 10)!;
    expect(r1.keepsake).toBe(true);
    expect(r1.state.player.materials[KEEP]).toBe(1);
    expect(r1.state.ledger.at(-1)?.reason).toBe('big_catch');
    expect(r1.state.player.wallet).toEqual(s0.player.wallet);
    expect(claimBigCatchKeepsake(r1.state, DAY, 11)).toBeNull();
    const r2 = claimBigCatchKeepsake(r1.state, DAY + 1, 12)!;
    expect(r2.keepsake).toBe(false);
    expect(r2.state.player.materials[KEEP]).toBe(1);
    expect(bigCatchLanded(r2.state)).toBe(2);
    expect(claimBigCatchKeepsake(s0, -1, 1)).toBeNull();
  });
  it('the claimed list stays short', () => {
    let s = fresh();
    for (let d = 0; d < BIG_CATCH_CLAIMED_KEEP + 5; d++) s = claimBigCatchKeepsake(s, DAY + d, d)!.state;
    expect(s.player.bigCatch!.claimed.length).toBe(BIG_CATCH_CLAIMED_KEEP);
    expect(bigCatchLanded(s)).toBe(BIG_CATCH_CLAIMED_KEEP + 5);
  });
  it('solo: own fish fill the meter, own pulls land it, the claim pays once', () => {
    let s = fresh();
    const at = T0 + 1000;
    for (let i = 0; i < BIG_CATCH_GOAL; i++) s = soloBigCatchFish(s, at);
    expect(bigCatchPhase(soloBigCatch(s, at), at)).toBe('rising');
    expect(soloBigCatchClaim(s, at)).toBeNull();
    for (let i = 1; i <= 60; i++) s = soloBigCatchReel(s, BIG_CATCH_PULLS_PER_S, at + i * 1000).state;
    const t = at + 61_000;
    expect(bigCatchPhase(soloBigCatch(s, t), t)).toBe('landed');
    expect(soloBigCatch(s, t).reelers[SOLO_REELER]!.pulls).toBeGreaterThanOrEqual(BIG_CATCH_MIN_PULLS);
    const c = soloBigCatchClaim(s, t)!;
    expect(c.keepsake).toBe(true);
    expect(c.state.player.materials[KEEP]).toBe(1);
    expect(soloBigCatchClaim(c.state, t)).toBeNull();
  });
  it('solo: a reel outside the event leaves the save untouched', () => {
    const s = fresh();
    expect(soloBigCatchReel(s, 5, T0).state).toBe(s);
  });
});
