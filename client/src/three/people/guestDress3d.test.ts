// DOLL POLISH r3: guests get the whole doll wardrobe, never a clashing colour pair, the same look every time; hats never
// leave a doll bald (a fringe under the brim), crowns of flowers sit on the full hair.
import { describe, expect, it } from 'vitest';
import { CLOTHING, guestLook, PALETTE_NAMES, type AvatarLook } from '@pixel-hotel/shared';
import { CLASH, colourDistance, dressGuest, GUEST_WARDROBE, guestLook3d, unclash, WINTER_WARDROBE } from './guestDress3d.ts';
import { BlockyBuilder } from './blocky/builder.ts';
import { buildBlocky, blockyPartsMissing } from './blocky/figure.ts';
import { HATS } from './blocky/hats.ts';
import { lookOf } from './look3d.ts';

const n = (i: number): (typeof PALETTE_NAMES)[number] => PALETTE_NAMES[i]!;
const pi = (name: string): number => PALETTE_NAMES.indexOf(name as (typeof PALETTE_NAMES)[number]);

describe('guest dress (3D)', () => {
  it('wardrobe ids are real clothing pieces of their slot', () => {
    for (const [slot, ids] of Object.entries(GUEST_WARDROBE)) {
      for (const id of ids) expect(CLOTHING.find((c) => c.id === id)?.slot, id).toBe(slot);
    }
  });

  it('EI-A1: guests never wear an ultra rare or legendary drawn piece (season wardrobe and 300 dressed guests too)', () => {
    const rank = (id: string | undefined): string => (id ? (CLOTHING.find((c) => c.id === id)?.rank ?? 'common') : 'common');
    const ok = (id: string | undefined): boolean => rank(id) === 'common' || rank(id) === 'rare';
    // Hair ids draw nothing in 3D (owner 3 Dec), so only the drawn slots count.
    const drawn = (w: Record<string, readonly string[]>): string[] => Object.entries(w).filter(([slot]) => slot !== 'hair').flatMap(([, ids]) => ids);
    for (const id of [...drawn(GUEST_WARDROBE), ...drawn(WINTER_WARDROBE)]) expect(ok(id), id).toBe(true);
    for (let i = 0; i < 300; i++) {
      for (const g of [dressGuest(guestLook(i)), dressGuest(guestLook(i), true)]) for (const id of [g.top, g.bottoms, g.hat, g.outer]) expect(ok(id), `${i} ${id}`).toBe(true);
    }
  });

  it('winter wardrobe ids are real pieces; the season dresses about 40% warmly and only changes those guests', () => {
    for (const [slot, ids] of Object.entries(WINTER_WARDROBE)) for (const id of ids) expect(CLOTHING.find((c) => c.id === id)?.slot, id).toBe(slot);
    let warm = 0;
    for (let i = 0; i < 200; i++) {
      const plain = dressGuest(guestLook(i));
      const cold = dressGuest(guestLook(i), true);
      if (JSON.stringify(cold) !== JSON.stringify(plain)) {
        warm++;
        expect(WINTER_WARDROBE.hat as readonly string[]).toContain(cold.hat);
      }
      expect(blockyPartsMissing(guestLook3d(guestLook(i), true))).toEqual([]);
    }
    expect(warm).toBeGreaterThan(40);
    expect(warm).toBeLessThan(120);
  });

  it('is stable for the same look and builds every part', () => {
    for (let i = 0; i < 60; i++) {
      expect(dressGuest(guestLook(i))).toEqual(dressGuest(guestLook(i)));
      expect(blockyPartsMissing(guestLook3d(guestLook(i)))).toEqual([]);
    }
  });

  it('gives guests variety: many hair styles, tops and some hats', () => {
    const looks = Array.from({ length: 80 }, (_, i) => dressGuest(guestLook(i + 1)));
    expect(new Set(looks.map((l) => l.hairStyle)).size).toBeGreaterThanOrEqual(10);
    expect(new Set(looks.map((l) => l.top)).size).toBeGreaterThanOrEqual(7);
    const hats = looks.filter((l) => l.hat).length;
    expect(hats).toBeGreaterThan(10);
    expect(hats).toBeLessThan(45);
  });

  it('never leaves a clash: hair vs skin, top vs hair and skin, legs vs top', () => {
    for (let i = 0; i < 200; i++) {
      const l = dressGuest(guestLook(i));
      expect(colourDistance(n(l.hair), n(l.skin)), `guest ${i} hair`).toBeGreaterThanOrEqual(CLASH.hairSkin);
      expect(colourDistance(n(l.shirt), n(l.hair)), `guest ${i} top`).toBeGreaterThanOrEqual(CLASH.topHair);
      expect(colourDistance(n(l.shirt), n(l.skin))).toBeGreaterThanOrEqual(CLASH.topSkin);
      expect(colourDistance(n(l.legs), n(l.shirt))).toBeGreaterThanOrEqual(CLASH.legsTop);
    }
  });

  it('fixes the owner examples (orange hair on tan skin, white hair on a cream top) and leaves good pairs alone', () => {
    const base: AvatarLook = { skin: pi('tan'), hair: pi('clay'), hairStyle: 'short', top: 'tunic', shirt: pi('forest'), bottoms: 'trousers', legs: pi('walnut'), shoes: pi('walnut') };
    expect(unclash(base).hair).not.toBe(pi('clay'));
    const pale = unclash({ ...base, skin: pi('tan'), hair: pi('silver'), shirt: pi('cream') });
    expect(pale.shirt).not.toBe(pi('cream'));
    const good = { ...base, hair: pi('walnut') };
    expect(unclash(good)).toEqual(good);
  });
});

describe('hats on dolls (r3)', () => {
  const pieces = (hat: string | undefined, hairStyle = 'short'): number => {
    const f = new BlockyBuilder();
    buildBlocky(f, { ...lookOf(guestLook(33)), hairStyle, hat });
    return f.pieces.length;
  };
  // NO HAIR (owner 3 Dec late, FIXLIST O22 C): a guest's hair style draws nothing, a hat sits on the bare head.
  it('a brimmed hat sits on the bare head: no hair pieces, whatever the hair style', () => {
    const plain = pieces(undefined, 'short');
    for (const hairStyle of GUEST_WARDROBE.hair) {
      expect(pieces(undefined, hairStyle), hairStyle).toBe(plain);
      expect(pieces('wool_cap', hairStyle), hairStyle).toBe(pieces('wool_cap', 'short'));
    }
    const f = new BlockyBuilder();
    buildBlocky(f, { ...lookOf(guestLook(33)), hairStyle: 'long', hat: 'wool_cap' });
    expect(f.hatBand).toBeNull();
  });
  it('flower crown and circlet rest on the head and add pieces; hoods still cover it', () => {
    expect(HATS.flower_crown!.onHair).toBe(true);
    expect(HATS.circlet!.onHair).toBe(true);
    const bare = pieces(undefined);
    expect(pieces('flower_crown')).toBeGreaterThan(bare);
    expect(pieces('circlet')).toBeGreaterThan(bare);
    expect(HATS.hood_coif!.hides).toBe('all');
  });
});
