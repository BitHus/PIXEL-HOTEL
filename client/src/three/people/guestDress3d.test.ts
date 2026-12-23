// DOLL POLISH r3: guests get the whole doll wardrobe, never a clashing colour pair, the same look every time; hats never
// leave a doll bald (a fringe under the brim), crowns of flowers sit on the full hair.
import { describe, expect, it } from 'vitest';
import { CLOTHING, guestLook, PALETTE_NAMES, REGULARS, regularLook, type AvatarLook } from '@pixel-hotel/shared';
import { CLASH, colourDistance, dressGuest, GUEST_WARDROBE, guestLook3d, guestWinter, HAT_DYES, OUTER_DYES, unclash, WINTER_GUEST_SHARE, WINTER_WARDROBE } from './guestDress3d.ts';
import { BlockyBuilder } from './blocky/builder.ts';
import { buildBlocky, blockyPartsMissing } from './blocky/figure.ts';
import { HATS } from './blocky/hats.ts';
import { fixedColors, lookOf } from './look3d.ts';
import { townLook3d } from '../square/townDress3d.ts';
import { guestLook3dOf } from '../tavern/regularLook3d.ts';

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

  it('winter wardrobe ids are real pieces; the season dresses its share warmly and only changes those guests', () => {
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
    expect(warm / 200).toBeGreaterThan(WINTER_GUEST_SHARE - 0.12);
    expect(warm / 200).toBeLessThan(WINTER_GUEST_SHARE + 0.12);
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

describe('VISITORS 23 DEC: a crowd, not copies', () => {
  const hatKey = (l: ReturnType<typeof lookOf>): string => `${l.hat ?? '-'}:${l.hatDye?.join('.') ?? ''}`;
  const crowds = (winter: boolean) => Array.from({ length: 60 }, (_, c) => {
    const out: ReturnType<typeof lookOf>[] = [];
    for (let i = 0; i < 10; i++) out.push(townLook3d(guestLook(1000 + c * 977 + i * 131), c * 977 + i * 131, winter, out));
    return out;
  });

  it('in a town crowd of ten no hat (kind + colour) shows more than three times, and nearly all outfits differ', () => {
    for (const winter of [false, true]) for (const crowd of crowds(winter)) {
      const n = new Map<string, number>();
      for (const l of crowd) n.set(hatKey(l), (n.get(hatKey(l)) ?? 0) + 1);
      if (n.size < 7) throw new Error([...n].join(' ; '));
      expect(Math.max(...n.values())).toBeLessThanOrEqual(3);
      expect(n.size).toBeGreaterThanOrEqual(7);
      expect(new Set(crowd.map((l) => `${hatKey(l)}|${l.top}|${l.topColor[1]}`)).size).toBeGreaterThanOrEqual(9);
    }
  });

  it('nobody in the crowd wears a hat or scarf in its own icon colours: those belong to the regulars and the player', () => {
    for (const [id, dyes] of [...Object.entries(HAT_DYES), ...Object.entries(OUTER_DYES)]) {
      const own = fixedColors(id, ['ink', 'ink']);
      for (const d of dyes) expect(`${d[0]}.${d[1]}.${d[2] ?? ''}`, id).not.toBe(`${own[0]}.${own[1]}.`);
    }
    // Every wardrobe hat has dyes, so a new one cannot bring the copies back.
    for (const hat of [...GUEST_WARDROBE.hat, ...WINTER_WARDROBE.hat]) expect(HAT_DYES[hat]?.length, hat).toBeGreaterThanOrEqual(3);
  });

  it('one person always wears the same, and a dyed look builds as many pieces as the plain one', () => {
    for (let i = 0; i < 80; i++) {
      const l = townLook3d(guestLook(i), i, true);
      expect(townLook3d(guestLook(i), i, true)).toEqual(l);
      const count = (x: typeof l): number => { const f = new BlockyBuilder(); buildBlocky(f, x); return f.pieces.length; };
      const { hatDye: _h, outerDye: _o, ...plain } = l;
      expect(count(l)).toBe(count(plain));
    }
  });

  it('a regular keeps the own hat, top and colours; in winter only a scarf is added', () => {
    for (const r of REGULARS.filter((x) => x.look)) {
      const own = regularLook(r);
      const g = { look: own, regular: r.id };
      expect(guestLook3dOf(g, false)).toEqual(lookOf(own));
      const { outer, outerDye: _d, ...cold } = guestLook3dOf(g, true);
      const { outer: was, ...plain } = lookOf(own);
      expect(cold).toEqual(plain);
      expect(outer).toBe(was && was !== 'belt' ? was : 'long_scarf');
    }
  });

  it('winter follows the season dates', () => {
    expect(guestWinter(Date.UTC(2026, 11, 23))).toBe(true);
    expect(guestWinter(Date.UTC(2026, 6, 1))).toBe(false);
  });
});
