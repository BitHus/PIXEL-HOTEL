// MI-16 FACES AND FOOTWEAR (19 Dec): 9 clothes for the thinnest slots (face 5, shoes 7, outer 9 before) plus a hand tool, on sources that
// exist today (Sela's tailor for the commons, the clothes packs for the rares and ultra rares), and the Master Builder set (loop land).
// Looks only: no money, no new id that save repair keeps (clothes are not in saveIds), pack rank odds unchanged.
import { describe, expect, it } from 'vitest';
import { CLOTHING, getClothing } from './clothing.ts';
import { getClothingSet, wornSet } from './clothingSets.ts';
import { MI16_PIECES } from './moreItems.ts';
import { getPack, packOdds } from './packs.ts';
import { repairKnownIds } from './saveIds.ts';
import { TAILOR_GOODS, tailorPrice } from './tailorStall.ts';

const VALUE: Record<string, number> = { common: 20, rare: 60, ultra_rare: 200 };
const PLAN: Record<string, [string, string, string]> = {
  chewing_straw: ['face', 'common', 'tailor'],
  dust_goggles: ['face', 'rare', 'pack'],
  moon_mask: ['face', 'ultra_rare', 'pack'],
  hobnail_boots: ['shoes', 'common', 'tailor'],
  steel_sabatons: ['shoes', 'rare', 'pack'],
  starstep_boots: ['shoes', 'ultra_rare', 'pack'],
  mason_apron: ['outer', 'common', 'tailor'],
  herald_sash: ['outer', 'rare', 'pack'],
  mason_trowel: ['hand', 'common', 'tailor'],
};

describe('MI-16 faces and footwear (9 clothes)', () => {
  it('9 pieces, one row each, slot / rank / source as planned, value = the rank band, names unique', () => {
    expect([...MI16_PIECES].sort()).toEqual(Object.keys(PLAN).sort());
    for (const [id, [slot, rank, source]] of Object.entries(PLAN)) {
      expect(CLOTHING.filter((c) => c.id === id), id).toHaveLength(1);
      const c = getClothing(id)!;
      expect([c.slot, c.rank, c.source, c.free], id).toEqual([slot, rank, source, false]);
      expect(c.baseValue, id).toBe(VALUE[rank]);
      expect(CLOTHING.filter((o) => o.name.toLowerCase() === c.name.toLowerCase()), id).toHaveLength(1);
      expect(c.icon?.colors, id).toHaveLength(2);
    }
  });

  it('the tailor sells the four commons for baseValue x 3 and never the pack pieces', () => {
    const commons = MI16_PIECES.filter((id) => getClothing(id)!.rank === 'common');
    expect(commons.sort()).toEqual(['chewing_straw', 'hobnail_boots', 'mason_apron', 'mason_trowel']);
    for (const id of commons) {
      expect(TAILOR_GOODS, id).toContain(id);
      expect(tailorPrice(id), id).toBe(60);
    }
    for (const id of MI16_PIECES.filter((x) => !commons.includes(x))) expect(tailorPrice(id), id).toBeNull();
  });

  it('the pack pieces join their rank rows; the rank odds stay Common 80 / 20 and Rare 70 / 25 / 5; the commons are never in a pack', () => {
    const pct = (id: string) => Object.fromEntries(packOdds(getPack(id)!).map((r) => [r.rank, Math.round(r.percent * 1000) / 1000]));
    expect(pct('common_clothes')).toEqual({ common: 80, rare: 20 });
    expect(pct('rare_clothes')).toEqual({ rare: 70, ultra_rare: 25, legendary: 5 });
    const ids = (pack: string, rank: string): string[] => packOdds(getPack(pack)!).find((r) => r.rank === rank)!.items.map((i) => i.id);
    for (const id of ['dust_goggles', 'steel_sabatons', 'herald_sash']) {
      expect(ids('common_clothes', 'rare'), id).toContain(id);
      expect(ids('rare_clothes', 'rare'), id).toContain(id);
    }
    for (const id of ['moon_mask', 'starstep_boots']) expect(ids('rare_clothes', 'ultra_rare'), id).toContain(id);
    for (const p of ['common_clothes', 'rare_clothes']) for (const r of packOdds(getPack(p)!)) {
      for (const id of ['chewing_straw', 'hobnail_boots', 'mason_apron', 'mason_trowel']) expect(r.items.map((i) => i.id), `${p} ${r.rank}`).not.toContain(id);
    }
  });

  it('Master Builder: goggles, apron, boots, trowel, one per slot; wearing all four is the set, three is not', () => {
    const set = getClothingSet('master_builder')!;
    expect(set).toMatchObject({ name: 'Master Builder', color: 'steel', loop: 'land' });
    expect(set.pieces).toEqual(['dust_goggles', 'mason_apron', 'hobnail_boots', 'mason_trowel']);
    const look = { face: 'dust_goggles', outer: 'mason_apron', shoesStyle: 'hobnail_boots', hand: 'mason_trowel' };
    expect(wornSet(look as never)?.id).toBe('master_builder');
    expect(wornSet({ ...look, hand: undefined } as never)).toBeNull();
  });

  it('no SAVE bump needed: clothing ids are not among the ids save repair keeps', () => {
    const known = repairKnownIds();
    for (const id of MI16_PIECES) expect(known.some((k) => k.endsWith(`:${id}`)), id).toBe(false);
  });
});
