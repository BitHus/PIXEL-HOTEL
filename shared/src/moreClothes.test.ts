// MI-3 HANDS, FEET AND FACES (docs/PLAN-MORE-ITEMS-10DEC.md): 13 clothes for the three thinnest slots. Every piece is a counted
// wardrobe item on a source that exists today (tailor, the clothes packs by rank, deeds, a special splice); values inside today's
// bands, pack rank odds unchanged, no new money.
import { describe, expect, it } from 'vitest';
import { CLOTHING, getClothing } from './clothing.ts';
import { FISH_TYPES } from './fish.ts';
import type { GameState } from './gameState.ts';
import { EMBER_TORCH_KINGS, LANDING_NET_KINDS, earnedHats, grantEarnedHats } from './hats.ts';
import { createNewPlayer } from './newPlayer.ts';
import { getPack, packOdds } from './packs.ts';
import { seedGrows } from './seeds.ts';
import { addSeen, enemyKey } from './seen.ts';
import { poolResultSeeds, spliceResult } from './spliceRule.ts';
import { TAILOR_GOODS, tailorPrice } from './tailorStall.ts';
import type { SeedId } from './types.ts';
import { clothingCount } from './wardrobe.ts';

const MI3: Record<string, [string, string, string]> = {
  leather_boots: ['shoes', 'common', 'tailor'],
  rope_sandals: ['shoes', 'common', 'tailor'],
  riding_boots: ['shoes', 'rare', 'pack'],
  gilded_slippers: ['shoes', 'ultra_rare', 'pack'],
  eye_patch: ['face', 'common', 'tailor'],
  kerchief_mask: ['face', 'common', 'tailor'],
  monocle: ['face', 'rare', 'pack'],
  half_mask: ['face', 'ultra_rare', 'pack'],
  wooden_ladle: ['hand', 'common', 'tailor'],
  broom: ['hand', 'common', 'tailor'],
  landing_net: ['hand', 'rare', 'fish'],
  bouquet: ['hand', 'rare', 'splice'],
  ember_torch: ['hand', 'ultra_rare', 'boss'],
};
/** Today's value of a piece of each rank (the bands the plan keeps). */
const VALUE: Record<string, number> = { common: 20, rare: 60, ultra_rare: 200 };
const fresh = (): GameState => createNewPlayer(undefined, 1000);

describe('MI-3 hands, feet and faces', () => {
  it('13 pieces, each once, slot / rank / source as planned, value inside its rank band', () => {
    expect(Object.keys(MI3)).toHaveLength(13);
    for (const [id, [slot, rank, source]] of Object.entries(MI3)) {
      expect(CLOTHING.filter((c) => c.id === id), id).toHaveLength(1);
      const c = getClothing(id)!;
      expect([c.slot, c.rank, c.source], id).toEqual([slot, rank, source]);
      expect(c.baseValue, id).toBe(VALUE[rank]);
      expect(c.free, id).toBe(false);
    }
  });

  it('the tailor sells the 6 commons for baseValue x 3 (a gem sink), nothing else of the batch', () => {
    const tailor = Object.keys(MI3).filter((id) => TAILOR_GOODS.includes(id)).sort();
    expect(tailor).toEqual(['broom', 'eye_patch', 'kerchief_mask', 'leather_boots', 'rope_sandals', 'wooden_ladle']);
    for (const id of tailor) expect(tailorPrice(id)).toBe(60);
  });

  it('packs: the rare pieces join the rare row, the ultra rares the Rare pack; the rank odds stay 80 / 20 and 70 / 25 / 5', () => {
    const pct = (id: string) => Object.fromEntries(packOdds(getPack(id)!).map((r) => [r.rank, Math.round(r.percent * 1000) / 1000]));
    expect(pct('common_clothes')).toEqual({ common: 80, rare: 20 });
    expect(pct('rare_clothes')).toEqual({ rare: 70, ultra_rare: 25, legendary: 5 });
    const ids = (pack: string, rank: string): string[] => packOdds(getPack(pack)!).find((r) => r.rank === rank)!.items.map((i) => i.id);
    for (const id of ['riding_boots', 'monocle']) expect(ids('common_clothes', 'rare'), id).toContain(id);
    for (const id of ['gilded_slippers', 'half_mask']) expect(ids('rare_clothes', 'ultra_rare'), id).toContain(id);
    // tailor, deed and splice pieces never come from a pack
    const all = packOdds(getPack('rare_clothes')!).concat(packOdds(getPack('common_clothes')!)).flatMap((r) => r.items.map((i) => i.id));
    for (const id of ['leather_boots', 'broom', 'landing_net', 'bouquet', 'ember_torch']) expect(all, id).not.toContain(id);
  });

  it(`deeds: ${LANDING_NET_KINDS} kinds of fish give the landing net, ${EMBER_TORCH_KINGS} Bone King kills the ember torch, once`, () => {
    let s = fresh();
    let seen = s.player.seen;
    for (const f of FISH_TYPES.slice(0, LANDING_NET_KINDS - 1)) seen = addSeen(seen, f.id, 1, 1);
    seen = addSeen(seen, enemyKey('bone_king'), EMBER_TORCH_KINGS - 1, 1);
    expect(earnedHats({ ...s.player, seen })).not.toContain('landing_net');
    expect(earnedHats({ ...s.player, seen })).not.toContain('ember_torch');
    seen = addSeen(seen, FISH_TYPES[LANDING_NET_KINDS - 1]!.id, 1, 2);
    seen = addSeen(seen, enemyKey('bone_king'), 1, 2);
    s = grantEarnedHats({ ...s, player: { ...s.player, seen } }, 3);
    expect(clothingCount(s.player, 'landing_net')).toBe(1);
    expect(clothingCount(s.player, 'ember_torch')).toBe(1);
    expect(s.ledger.at(-1)).toMatchObject({ reason: 'deed' });
    expect(s.ledger.at(-1)!.gemsDelta ?? 0).toBe(0);
    // a second check gives nothing more
    expect(grantEarnedHats(s, 4)).toBe(s);
  });

  it('splice: honeybloom + flaxbloom grow the bouquet seed (its recipe only, not in the general pool)', () => {
    expect(spliceResult('honeybloom_seed' as SeedId, 'flaxbloom_seed' as SeedId)).toBe('bouquet_seed');
    expect(spliceResult('flaxbloom_seed' as SeedId, 'honeybloom_seed' as SeedId)).toBe('bouquet_seed');
    expect(poolResultSeeds()).not.toContain('bouquet_seed');
    expect(seedGrows('bouquet_seed' as SeedId)).toEqual({ kind: 'clothing', id: 'bouquet' });
  });
});
