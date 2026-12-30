import { describe, expect, it } from 'vitest';
import { FISH_TYPES } from './fish.ts';
import { bankCatchResult } from './fishing.ts';
import { bigTrophy, fishTrophyId, grantFishTrophies, isFishTrophy, trophyCatch, trophyFishOf, trophyFromCm, fishTrophyProgress } from './fishTrophy.ts';
import { fishDrawLength } from './fishWeight.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import { createNewPlayer } from './newPlayer.ts';
import { showcaseView } from './showcase.ts';

const pike = FISH_TYPES.find((f) => f.id === 'stripe_pike')!;
const at = pike.maxCm!;
const land = (s: ReturnType<typeof createNewPlayer>, cm: number) =>
  bankCatchResult(s, { phase: 'done', outcome: 'caught', catchId: pike.id, rank: pike.rank, cm } as unknown as Parameters<typeof bankCatchResult>[1], 9_000, () => 0.99)!;
const mine = (s: ReturnType<typeof createNewPlayer>) => s.items.filter((i) => isFishTrophy(i.typeId));

describe('the wall trophies', () => {
  it('every fish has its own: bound, worth nothing, no appeal, the big ones on the big board', () => {
    expect(FURNITURE_TYPES.filter((t) => isFishTrophy(t.id))).toHaveLength(FISH_TYPES.length);
    for (const f of FISH_TYPES) {
      const t = getFurnitureType(fishTrophyId(f.id));
      expect([t.show, t.showFish, trophyFishOf(t.id), t.wall, t.noDrop, t.appeal, t.baseValue, t.inCatalog, t.rank], f.id).toEqual(['trophy', f.id, f.id, true, true, 0, 0, false, f.rank]);
      expect(t.w, f.id).toBe(bigTrophy(f) ? 64 : 48);
      expect(trophyFromCm(f)).toBeGreaterThan(f.minCm!);
      expect(trophyFromCm(f)).toBeLessThanOrEqual(f.maxCm!);
      expect(trophyFromCm(f) / f.maxCm!).toBeGreaterThanOrEqual(0.95);
    }
  });

  it('one centimetre short gives none; at the length it comes once; a longer one makes it grow', () => {
    const from = trophyFromCm(pike);
    const small = land(createNewPlayer(), from - 1);
    expect([small.trophy, mine(small.state).length]).toEqual([undefined, 0]);
    expect(fishTrophyProgress(small.state.player, pike.id)).toMatchObject({ cm: from - 1, short: 1, earned: false });
    const first = land(small.state, from);
    expect(first.trophy).toEqual({ won: true, perfect: from >= at, maxCm: at });
    expect(mine(first.state).map((i) => i.roomId)).toEqual([null]);
    expect(first.state.player.materials[pike.id as 'mudfin']).toBe((small.state.player.materials[pike.id as 'mudfin'] ?? 0) + 1);
    const best = land(first.state, at);
    expect(best.trophy).toEqual({ won: false, perfect: true, maxCm: at });
    expect(mine(best.state)).toHaveLength(1);
    expect(showcaseView(best.state, mine(best.state)[0]!.uid)?.plaque ?? null).toBeNull(); // in the bag: nothing to show yet
    const hung = { ...best.state, items: best.state.items.map((i) => (isFishTrophy(i.typeId) ? { ...i, roomId: best.state.tavern.roomId } : i)) };
    expect(showcaseView(hung, mine(hung)[0]!.uid)?.plaque).toMatchObject({ id: pike.id, cm: at });
  });

  it('nothing to give = the very same state; a thing that is no fish is no trophy', () => {
    const s = createNewPlayer();
    expect(grantFishTrophies(s, 1)).toBe(s);
    expect(trophyCatch('old_boot', 30)).toBeNull();
    expect(trophyCatch(pike.id, null)).toBeNull();
  });
});

describe('how big a fish looks', () => {
  const wall = { min: 0.3, max: 1.5 };
  it('each centimetre more shows, for every kind, and the heaviest stays inside the limit', () => {
    for (const f of FISH_TYPES) {
      let last = 0;
      for (let cm = f.minCm!; cm <= f.maxCm!; cm++) {
        const l = fishDrawLength(f.id, cm, wall);
        expect(l, `${f.id} ${cm}`).toBeGreaterThan(last);
        expect(l).toBeLessThanOrEqual(wall.max);
        last = l;
      }
    }
  });
  it('a big pike looks much bigger than a small minnow', () => {
    expect(fishDrawLength('stripe_pike', at, wall) / fishDrawLength('reed_minnow', 6, wall)).toBeGreaterThan(1.6);
  });
});
