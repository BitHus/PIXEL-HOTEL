// MI-10 FOUR OUTFITS (docs/PLAN-MORE-ITEMS-10DEC.md): 12 new clothing pieces for the Woodsman, Wandering Bard, Market Peddler and
// Greenfinger sets. Every piece is a counted wardrobe item on a source that exists today (the tailor for the commons, the clothes
// packs' rare row for the rares); values inside today's bands, pack rank odds unchanged, no new money, the set extra is looks only.
import { describe, expect, it } from 'vitest';
import { CLOTHING, getClothing, SLOT_FIELD } from './clothing.ts';
import { getClothingSet, validateSets, wornSet } from './clothingSets.ts';
import { START_LOOK } from './config.ts';
import type { AvatarLook } from './avatar.ts';
import { isValidIcon } from './icons.ts';
import { MI10_OUTFIT_PIECES } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { getPack, packOdds } from './packs.ts';
import { TAILOR_GOODS, buyClothes, tailorPrice } from './tailorStall.ts';
import { clothingCount } from './wardrobe.ts';

const MI10: Record<string, [string, string, string]> = {
  woodsman_cap: ['hat', 'rare', 'woods'],
  check_overshirt: ['top', 'common', 'tailor'],
  rope_sash: ['outer', 'common', 'tailor'],
  plumed_beret: ['hat', 'rare', 'pack'],
  motley_doublet: ['top', 'rare', 'pack'],
  lute: ['hand', 'rare', 'pack'],
  peddler_hat: ['hat', 'common', 'tailor'],
  patch_coat: ['top', 'common', 'tailor'],
  coin_purse: ['outer', 'common', 'tailor'],
  peddler_pack: ['back', 'rare', 'pack'],
  leaf_jerkin: ['top', 'rare', 'splice'],
  vine_wrap: ['bottoms', 'rare', 'splice'],
  hatchet: ['hand', 'rare', 'woods'],
};
const VALUE: Record<string, number> = { common: 20, rare: 60 };
const SETS: Record<string, string[]> = {
  woodsman: ['woodsman_cap', 'check_overshirt', 'rope_sash', 'leather_boots', 'hatchet'],
  wandering_bard: ['plumed_beret', 'motley_doublet', 'striped_hose', 'lute'],
  market_peddler: ['peddler_hat', 'patch_coat', 'coin_purse', 'peddler_pack'],
  greenfinger: ['flower_crown', 'leaf_jerkin', 'vine_wrap', 'greenleaf_wings'],
};

describe('MI-10 four outfits', () => {
  it('13 pieces, each once, slot / rank / source as planned, value in its rank band, a valid icon, never free or hair', () => {
    expect(Object.keys(MI10).sort()).toEqual([...MI10_OUTFIT_PIECES].sort());
    expect(MI10_OUTFIT_PIECES).toHaveLength(13);
    for (const [id, [slot, rank, source]] of Object.entries(MI10)) {
      expect(CLOTHING.filter((c) => c.id === id), id).toHaveLength(1);
      const c = getClothing(id)!;
      expect([c.slot, c.rank, c.source], id).toEqual([slot, rank, source]);
      expect(c.baseValue, id).toBe(VALUE[rank]);
      expect(c.free, id).toBe(false);
      expect(c.starter, id).toBeUndefined();
      expect(isValidIcon(c.icon), id).toBe(true);
      expect(c.unlock, id).toBeTruthy();
      if (slot === 'hat') expect(c.hides, id).toBe('front');
    }
  });

  it('the tailor sells the 5 commons for baseValue x 3 gems (a sink); a buy is one wardrobe copy through the ledger', () => {
    const tailor = MI10_OUTFIT_PIECES.filter((id) => TAILOR_GOODS.includes(id)).sort();
    expect(tailor).toEqual(['check_overshirt', 'coin_purse', 'patch_coat', 'peddler_hat', 'rope_sash']);
    for (const id of tailor) expect(tailorPrice(id)).toBe(60);
    for (const id of MI10_OUTFIT_PIECES.filter((i) => !tailor.includes(i))) expect(tailorPrice(id), id).toBeNull();
    const s0 = createNewPlayer(undefined, 1000);
    const s1 = buyClothes(s0, 'patch_coat', 2000)!;
    expect(clothingCount(s1.player, 'patch_coat')).toBe(1);
    expect(s1.player.wallet.gems).toBe(s0.player.wallet.gems - 60);
    expect(s1.ledger.at(-1)).toMatchObject({ reason: 'catalog' });
  });

  it('packs: the 4 pack rares join the rare row of both clothes packs; the rank odds stay 80 / 20 and 70 / 25 / 5; commons never in a pack', () => {
    const pct = (id: string) => Object.fromEntries(packOdds(getPack(id)!).map((r) => [r.rank, Math.round(r.percent * 1000) / 1000]));
    expect(pct('common_clothes')).toEqual({ common: 80, rare: 20 });
    expect(pct('rare_clothes')).toEqual({ rare: 70, ultra_rare: 25, legendary: 5 });
    const ids = (pack: string, rank: string): string[] => packOdds(getPack(pack)!).find((r) => r.rank === rank)!.items.map((i) => i.id);
    const rares = MI10_OUTFIT_PIECES.filter((id) => getClothing(id)!.rank === 'rare' && getClothing(id)!.source === 'pack');
    expect(rares).toHaveLength(4);
    // 18 Dec: the deed pieces (trees felled, splice recipes found) are never in a pack
    for (const id of ['woodsman_cap', 'hatchet', 'leaf_jerkin', 'vine_wrap']) {
      expect(ids('common_clothes', 'rare'), id).not.toContain(id);
      expect(ids('rare_clothes', 'rare'), id).not.toContain(id);
    }
    for (const id of rares) {
      expect(ids('common_clothes', 'rare'), id).toContain(id);
      expect(ids('rare_clothes', 'rare'), id).toContain(id);
    }
    // the rank rows of each pack still add up to 100%
    for (const pack of ['common_clothes', 'rare_clothes']) expect(packOdds(getPack(pack)!).reduce((n, r) => n + r.percent, 0), pack).toBeCloseTo(100, 9);
    const all = packOdds(getPack('rare_clothes')!).concat(packOdds(getPack('common_clothes')!)).flatMap((r) => r.items.map((i) => i.id));
    for (const id of MI10_OUTFIT_PIECES.filter((i) => getClothing(i)!.rank === 'common')) expect(all, id).not.toContain(id);
  });

  it('four new sets, valid, each piece in its own slot; wearing all four pieces gives the set (looks only: a colour, no money field)', () => {
    for (const [id, pieces] of Object.entries(SETS)) {
      const s = getClothingSet(id)!;
      expect(s, id).toBeDefined();
      expect(s.pieces, id).toEqual(pieces);
      expect(validateSets([s]), id).toEqual([]);
      expect(Object.keys(s).sort(), id).toEqual(['color', 'id', 'loop', 'name', 'pieces']);
      const look: AvatarLook = { ...START_LOOK };
      for (const p of pieces) (look as unknown as Record<string, string>)[SLOT_FIELD[getClothing(p)!.slot]] = p;
      expect(wornSet(look)?.id, id).toBe(id);
    }
    // every new piece belongs to exactly one of the four sets
    for (const p of MI10_OUTFIT_PIECES) expect(Object.values(SETS).filter((ps) => ps.includes(p)), p).toHaveLength(1);
  });
});
