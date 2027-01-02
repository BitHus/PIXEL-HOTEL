import { describe, expect, it } from 'vitest';
import { FISH_BITE_MS, FISH_TICK_MS } from './config.ts';
import { FISH_CHEST, SURPRISE_TIERS, type SurpriseTier } from './config/surprise.ts';
import { castFishChest, fishChestAfter, landFishChest, withFishChest, type FishChestMemo } from './fishChest.ts';
import { bankCatchResult, fishInBox, fishStep, newFishSession, type FishInput, type FishSession } from './fishing.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { getSurpriseSource } from './surprise.ts';
import { firstSurprisePending, surpriseSeenKey } from './surpriseGrant.ts';
import { openFinds } from './closedFinds.ts';
import { addSeen } from './seen.ts';

const fresh = (): GameState => createNewPlayer();
const session = (seed = 1): FishSession => newFishSession(seededRng(seed));
const SEEN_FISH = { seen: addSeen({}, surpriseSeenKey('fish'), 1, 0) };
const NONE = { seen: {} };

/** Plays a line to its end: hooks at the bite and keeps the box on the catch (`hold` false = never hooks or holds). */
function play(s0: FishSession, seed: number, how: 'land' | 'miss' | 'slack'): FishSession {
  const rng = seededRng(seed);
  let s = s0;
  for (let i = 0; i < 6000 && s.phase !== 'done'; i++) {
    const inputs: FishInput[] = [];
    if (s.phase === 'bite' && how !== 'miss') inputs.push({ t: 'press' });
    else if (s.phase === 'reel' && how === 'land') inputs.push(s.fishPos > s.boxPos ? { t: 'press' } : { t: 'release' });
    else if (s.phase === 'reel' && how === 'slack') inputs.push({ t: 'release' });
    s = fishStep(s, inputs, FISH_TICK_MS, rng);
  }
  return s;
}

describe('the chest on the line: the cast', () => {
  it('switched off: the same session and no random draw', () => {
    let draws = 0;
    const rng = () => (draws++, 0);
    const s = session();
    expect(castFishChest(s, { tier: 'gold', left: 3, place: 'lake' }, 'lake', NONE, rng, false)).toBe(s);
    expect(draws).toBe(0);
  });

  it('about one cast in 30 brings a chest, in the tier odds of the source; every other cast is untouched', () => {
    const src = getSurpriseSource('fish_chest');
    const rng = seededRng(77);
    const s = session();
    const n = 120_000;
    const tiers: Record<SurpriseTier, number> = { bronze: 0, silver: 0, gold: 0, diamond: 0 };
    let chests = 0;
    for (let i = 0; i < n; i++) {
      const c = castFishChest(s, null, 'lake', SEEN_FISH, rng, true);
      if (!c.chest) {
        expect(c).toBe(s);
        continue;
      }
      chests++;
      tiers[c.chest]++;
    }
    expect(chests / n).toBeCloseTo(src.trigger.perCast as number, 2);
    const odds = src.tiers![0]!.odds;
    SURPRISE_TIERS.forEach((t, i) => expect((tiers[t] / chests) * 100).toBeGreaterThan(odds[i]! - 1.5));
    SURPRISE_TIERS.forEach((t, i) => expect((tiers[t] / chests) * 100).toBeLessThan(odds[i]! + 1.5));
  });

  it('the first fishing chest ever is Bronze and marked first', () => {
    const always = () => 0.0001; // under the chance per cast
    const hi = (() => {
      let i = 0;
      return () => (i++ === 0 ? 0.0001 : 0.999); // a chest, then the top of the tier odds
    })();
    expect(castFishChest(session(), null, 'lake', SEEN_FISH, hi, true).chest).toBe('diamond');
    const first = castFishChest(session(), null, 'lake', NONE, (() => {
      let i = 0;
      return () => (i++ === 0 ? 0.0001 : 0.999);
    })(), true);
    expect(first.chest).toBe('bronze');
    expect(first.chestFirst).toBe(true);
    expect(castFishChest(session(), null, 'lake', SEEN_FISH, always, true).chestFirst).toBeUndefined();
  });

  it('a chest replaces the catch: no size, the tier reel rank, a heavier box', () => {
    const s = session(3);
    for (const tier of SURPRISE_TIERS) {
      const c = withFishChest(s, tier);
      expect(c.chest).toBe(tier);
      expect(c.cm).toBeNull();
      expect(c.rank).toBe(FISH_CHEST.reelRank[tier]);
      expect(c.gravityScale).toBeCloseTo(s.gravityScale * FISH_CHEST.gravity);
      expect(c.waitMs).toBe(s.waitMs);
    }
  });

  it('a remembered chest of this water comes back without a random draw; another water rolls as usual', () => {
    const memo: FishChestMemo = { tier: 'gold', left: 2, place: 'lake' };
    let draws = 0;
    const none = () => (draws++, 0.9);
    expect(castFishChest(session(), memo, 'lake', SEEN_FISH, none, true).chest).toBe('gold');
    expect(draws).toBe(0);
    expect(castFishChest(session(), memo, 'realm', SEEN_FISH, none, true).chest).toBeUndefined();
    expect(draws).toBe(1);
  });
});

describe('the chest on the line: the reel and the memory', () => {
  it('is hooked and reeled like a catch: a HEAVY pull, the bite window of its reel rank, and it can be landed in every tier', () => {
    for (const tier of SURPRISE_TIERS) {
      let landed = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const s0 = withFishChest(session(seed), tier);
        let s = s0;
        const rng = seededRng(seed);
        while (s.phase === 'wait') s = fishStep(s, [], FISH_TICK_MS, rng);
        expect(s.biteMs).toBe(FISH_BITE_MS[FISH_CHEST.reelRank[tier]]);
        s = fishStep(s, [{ t: 'press' }], FISH_TICK_MS, rng);
        expect(s.fight).toBe('heavy');
        const end = play(s0, seed, 'land');
        if (end.outcome === 'caught') {
          landed++;
          expect(end.events.find((e) => e.t === 'caught')).toMatchObject({ chest: tier, cm: null });
        }
      }
      expect(landed).toBeGreaterThan(0);
    }
    expect(fishInBox({ fishPos: 10, boxPos: 10, boxSize: 4 })).toBe(true);
  });

  it('got away: it waits for the next 3 casts of that water, then it is gone; landed = gone at once', () => {
    const lost = play(withFishChest(session(2), 'silver'), 2, 'miss');
    expect(lost.outcome).toBe('missed');
    let memo = fishChestAfter(lost, null, 'lake');
    expect(memo).toEqual({ tier: 'silver', left: FISH_CHEST.memoryCasts, place: 'lake' });
    for (let i = FISH_CHEST.memoryCasts; i > 0; i--) {
      const again = castFishChest(session(10 + i), memo, 'lake', SEEN_FISH, () => 0.9, true);
      expect(again.chest).toBe('silver');
      const slack = play(again, i, 'slack');
      expect(slack.outcome).toBe('escaped');
      memo = fishChestAfter(slack, memo, 'lake');
      expect(memo?.left ?? 0).toBe(i - 1);
    }
    expect(memo).toBeNull();
    const kept: FishChestMemo = { tier: 'gold', left: 2, place: 'lake' };
    expect(fishChestAfter({ chest: 'gold', outcome: 'caught' }, kept, 'lake')).toBeNull();
  });

  it('pulled up early or taken in: the chest never bit, nothing is used up; a first chest stays first', () => {
    const memo: FishChestMemo = { tier: 'gold', left: 2, place: 'lake' };
    expect(fishChestAfter({ chest: 'gold', outcome: 'early' }, memo, 'lake')).toBe(memo);
    expect(fishChestAfter({ chest: 'gold', outcome: 'cancelled' }, memo, 'lake')).toBe(memo);
    expect(fishChestAfter({ chest: 'bronze', chestFirst: true, outcome: 'early' }, null, 'lake')).toEqual({ tier: 'bronze', left: FISH_CHEST.memoryCasts, place: 'lake', first: true });
    expect(fishChestAfter({ outcome: 'caught' }, memo, 'lake')).toBe(memo);
    expect(fishChestAfter({ outcome: 'missed' }, null, 'lake')).toBeNull();
  });
});

describe('the chest on the line: landing it', () => {
  const landed = (state: GameState, s: Parameters<typeof landFishChest>[1], seed: number, at: number) => {
    const g = landFishChest(state, s, seededRng(seed), at)!;
    const o = openFinds(g.state, [g.find.id], at);
    return { state: o.state, opened: o.opened[0]! };
  };
  it('goes closed into the bag and opens from there: items through the ledger (pickup), never gems or gold, no fish banked, and the first one has fixed contents', () => {
    const state = fresh();
    expect(firstSurprisePending(state.player, 'fish')).toBe(true);
    expect(state.player.wallet.gems).toBeGreaterThan(0);
    const first = landed(state, { chest: 'bronze', chestFirst: true, outcome: 'caught' }, 4, 1000);
    expect(first.opened.first).toBe(true);
    expect(first.opened.source).toBe('fish_chest');
    expect(first.opened.loot.length).toBeGreaterThan(0);
    expect(first.state.player.wallet).toEqual(state.player.wallet);
    expect(firstSurprisePending(first.state.player, 'fish')).toBe(false);
    const entry = first.state.ledger[first.state.ledger.length - 1]!;
    expect(entry.reason).toBe('pickup');
    expect(entry.note).toBe('surprise fish_chest bronze');
    for (const tier of SURPRISE_TIERS)
      for (let seed = 1; seed <= 40; seed++) {
        const g = landed(first.state, { chest: tier, outcome: 'caught' }, seed, 2000);
        expect(g.opened.first).toBe(false);
        expect(g.opened.loot.length).toBeGreaterThan(0);
        expect(g.state.player.wallet).toEqual(first.state.player.wallet);
      }
  });

  it('nothing unless a chest was landed; a chest line never banks its hidden catch', () => {
    const state = fresh();
    expect(landFishChest(state, { chest: 'gold', outcome: 'escaped' }, seededRng(1), 0)).toBeNull();
    expect(landFishChest(state, { outcome: 'caught' }, seededRng(1), 0)).toBeNull();
    const s = { ...withFishChest(session(5), 'gold'), phase: 'done' as const, outcome: 'caught' as const };
    expect(bankCatchResult(state, s, 0, seededRng(1))).toBeNull();
  });
});
