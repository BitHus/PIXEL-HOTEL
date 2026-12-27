// MI-6 ON YOUR BACK (docs/PLAN-MORE-ITEMS-10DEC.md): 8 back pieces on sources that exist today (tailor, the clothes packs by rank,
// deeds from what Player.seen / mineVisits already remember, a special splice); values inside today's bands, pack rank odds unchanged,
// no new money.
import { describe, expect, it } from 'vitest';
import { CLOTHING, getClothing } from './clothing.ts';
import { FISH_TYPES } from './fish.ts';
import type { GameState } from './gameState.ts';
import { BUCKLER_MIMICS, DUSK_WINGS_KINGS, FISH_BASKET_CATCHES, ORE_HOD_VISITS, earnedHats, grantEarnedHats } from './hats.ts';
import { MI6_BACK_PIECES } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { getPack, packOdds } from './packs.ts';
import { seedGrows } from './seeds.ts';
import { addSeen, enemyKey } from './seen.ts';
import { poolResultSeeds, spliceResult } from './spliceRule.ts';
import { TAILOR_GOODS, tailorPrice } from './tailorStall.ts';
import type { SeedId } from './types.ts';
import { clothingCount } from './wardrobe.ts';

const MI6: Record<string, [string, string]> = {
  seed_basket: ['common', 'tailor'],
  quiver: ['common', 'pack'],
  fish_basket: ['common', 'fish'],
  ore_hod: ['rare', 'mine'],
  buckler: ['rare', 'loot'],
  pilgrim_cape: ['rare', 'pack'],
  greenleaf_wings: ['ultra_rare', 'splice'],
  dusk_wings: ['ultra_rare', 'boss'],
};
const VALUE: Record<string, number> = { common: 20, rare: 60, ultra_rare: 200 };
const fresh = (): GameState => createNewPlayer(undefined, 1000);

describe('MI-6 on your back', () => {
  it('8 back pieces, each once, rank / source as planned, value inside its rank band, names unique', () => {
    expect(Object.keys(MI6).sort()).toEqual([...MI6_BACK_PIECES].sort());
    for (const [id, [rank, source]] of Object.entries(MI6)) {
      expect(CLOTHING.filter((c) => c.id === id), id).toHaveLength(1);
      const c = getClothing(id)!;
      expect([c.slot, c.rank, c.source], id).toEqual(['back', rank, source]);
      expect(c.baseValue, id).toBe(VALUE[rank]);
      expect(c.free, id).toBe(false);
      expect(CLOTHING.filter((o) => o.name.toLowerCase() === c.name.toLowerCase()), id).toHaveLength(1);
    }
    // back 3 -> 11; MI-10: + the peddler's pack = 12; EI-A3 piece 19: + the keg pack (renown rank 2) = 13; the moth wings were the only legendary back piece until V6
    // SURPRISE LADDER V6: + the ore-sling pack, the pearlscale mantle and the vigil cloak (ladder set pieces, from containers only) = 16; + the hearthkeeper's mantle (level 100) = 17
    expect(CLOTHING.filter((c) => c.slot === 'back')).toHaveLength(17);
    expect(CLOTHING.filter((c) => c.slot === 'back' && c.rank === 'legendary').map((c) => c.id)).toEqual(['moth_wings', 'pearlscale_mantle', 'vigil_cloak', 'hearthkeeper_mantle']);
  });

  it('the tailor sells the seed basket for baseValue x 3, nothing else of the batch', () => {
    expect(MI6_BACK_PIECES.filter((id) => TAILOR_GOODS.includes(id))).toEqual(['seed_basket']);
    expect(tailorPrice('seed_basket')).toBe(60);
  });

  it('packs: quiver joins the common row, the pilgrim cape the rare rows; rank odds stay 80 / 20 and 70 / 25 / 5', () => {
    const pct = (id: string) => Object.fromEntries(packOdds(getPack(id)!).map((r) => [r.rank, Math.round(r.percent * 1000) / 1000]));
    expect(pct('common_clothes')).toEqual({ common: 80, rare: 20 });
    expect(pct('rare_clothes')).toEqual({ rare: 70, ultra_rare: 25, legendary: 5 });
    const ids = (pack: string, rank: string): string[] => packOdds(getPack(pack)!).find((r) => r.rank === rank)!.items.map((i) => i.id);
    expect(ids('common_clothes', 'common')).toContain('quiver');
    expect(ids('common_clothes', 'rare')).toContain('pilgrim_cape');
    expect(ids('rare_clothes', 'rare')).toContain('pilgrim_cape');
    const all = ['common_clothes', 'rare_clothes'].flatMap((p) => packOdds(getPack(p)!).flatMap((r) => r.items.map((i) => i.id)));
    for (const id of ['seed_basket', 'fish_basket', 'ore_hod', 'buckler', 'greenleaf_wings', 'dusk_wings']) expect(all, id).not.toContain(id);
  });

  it('deeds: fish caught, mine visits, mimics and Bone Kings give their piece once, through the ledger, no gems', () => {
    let s = fresh();
    let seen = s.player.seen;
    // FISH_BASKET_CATCHES - 1 catches of one kind (so the landing net's kinds count stays far away)
    seen = addSeen(seen, FISH_TYPES[0]!.id, FISH_BASKET_CATCHES - 1, 1);
    seen = addSeen(seen, enemyKey('mimic'), BUCKLER_MIMICS - 1, 1);
    seen = addSeen(seen, enemyKey('bone_king'), DUSK_WINGS_KINGS - 1, 1);
    const before = earnedHats({ ...s.player, seen, mineVisits: ORE_HOD_VISITS - 1 });
    for (const id of ['fish_basket', 'ore_hod', 'buckler', 'dusk_wings']) expect(before, id).not.toContain(id);
    expect(before).toContain('ember_torch'); // 4 kings: the torch yes, the wings not yet
    seen = addSeen(seen, FISH_TYPES[1]!.id, 1, 2);
    seen = addSeen(seen, enemyKey('mimic'), 1, 2);
    seen = addSeen(seen, enemyKey('bone_king'), 1, 2);
    s = grantEarnedHats({ ...s, player: { ...s.player, seen, mineVisits: ORE_HOD_VISITS } }, 3);
    for (const id of ['fish_basket', 'ore_hod', 'buckler', 'dusk_wings']) expect(clothingCount(s.player, id), id).toBe(1);
    expect(s.ledger.at(-1)).toMatchObject({ reason: 'deed' });
    expect(s.ledger.at(-1)!.gemsDelta ?? 0).toBe(0);
    expect(grantEarnedHats(s, 4)).toBe(s);
  });

  it('splice: flower crown + hopvine grow the greenleaf wings seed (its recipe only, not in the general pool)', () => {
    expect(spliceResult('flower_crown_seed' as SeedId, 'hopvine_seed' as SeedId)).toBe('greenleaf_wings_seed');
    expect(spliceResult('hopvine_seed' as SeedId, 'flower_crown_seed' as SeedId)).toBe('greenleaf_wings_seed');
    expect(poolResultSeeds()).not.toContain('greenleaf_wings_seed');
    expect(seedGrows('greenleaf_wings_seed' as SeedId)).toEqual({ kind: 'clothing', id: 'greenleaf_wings' });
  });
});
