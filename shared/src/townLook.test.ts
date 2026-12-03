import { describe, expect, it } from 'vitest';
import { isPaletteName } from './palette.ts';
import { TOWN } from './square.ts';
import { SQUARE_FESTIVALS } from './squareFestival.ts';
import { FACADE_VARIANTS, facadeLook, hasChimney, lampBanner, SHOP_SIGNS, townFacades } from './townLook.ts';

describe('TM2 TOWN LOOK: facade variants', () => {
  const looks = townFacades();

  it('every one of the 16 facades has a look in palette colours, and all three variants are used', () => {
    expect(looks.length).toBe(TOWN.buildings.length);
    expect(looks.length).toBe(16);
    for (const l of looks) {
      expect(FACADE_VARIANTS).toContain(l.variant);
      for (const c of [l.plaster, l.shutters, ...l.boxes.flat()]) expect(isPaletteName(c), c).toBe(true);
      for (const b of l.boxes) expect(b.length).toBe(3);
      expect(l.boxes.length).toBeLessThanOrEqual(2);
    }
    for (const v of FACADE_VARIANTS) expect(looks.filter((l) => l.variant === v).length, v).toBeGreaterThanOrEqual(4);
  });

  it('two houses next to each other in a row never wear the same variant', () => {
    const rows = new Map<number, { col: number; v: string }[]>();
    TOWN.buildings.forEach((b, i) => {
      if (b.typeId === 'town_tavern') return;
      rows.set(b.row, [...(rows.get(b.row) ?? []), { col: b.col, v: looks[i]!.variant }]);
    });
    for (const list of rows.values()) {
      list.sort((a, b) => a.col - b.col);
      for (let i = 1; i < list.length; i++) if (list[i]!.col - list[i - 1]!.col < 8) expect(list[i]!.v, `col ${list[i]!.col}`).not.toBe(list[i - 1]!.v);
    }
  });

  it('shutters never take the roof colour; the tavern keeps its own front (no boxes, no shop sign, a chimney)', () => {
    TOWN.buildings.forEach((b, i) => expect(looks[i]!.shutters, b.name).not.toBe(b.roof));
    const t = looks[TOWN.buildings.findIndex((b) => b.typeId === 'town_tavern')]!;
    expect(t).toMatchObject({ tavern: true, variant: 'frame', sign: null, chimney: true });
    expect(t.boxes.length).toBe(0);
  });

  it('a few shops hang a sign (3 to 6), each a known emblem, and most houses have a window box', () => {
    const signs = looks.filter((l) => l.sign);
    expect(signs.length).toBeGreaterThanOrEqual(3);
    expect(signs.length).toBeLessThanOrEqual(6);
    for (const l of signs) expect(SHOP_SIGNS).toContain(l.sign);
    expect(new Set(signs.map((l) => l.sign)).size).toBe(signs.length);
    expect(looks.filter((l) => l.boxes.length > 0).length).toBeGreaterThanOrEqual(9);
  });

  it('the look is stable (same input, same look) and the chimney rule is every other house', () => {
    TOWN.buildings.forEach((b, i) => expect(facadeLook(b, i)).toEqual(looks[i]));
    const n = TOWN.buildings.filter(hasChimney).length;
    expect(n).toBe(8);
    expect(n).toBe(looks.filter((l) => l.chimney).length);
  });
});

describe('TM2 TOWN LOOK: lamp-post banners', () => {
  it('the plain town cycles three cloths under a gold band with a crest', () => {
    const cloths = [0, 1, 2, 3].map((i) => lampBanner(null, i).cloth);
    expect(new Set(cloths).size).toBe(3);
    expect(cloths[3]).toBe(cloths[0]);
    expect(lampBanner(null, 0)).toMatchObject({ band: 'gold', mark: 'crest' });
  });

  it('a festival hangs its own banners from the festival data (Midwinter: a snow cross), in palette colours', () => {
    for (const f of SQUARE_FESTIVALS) {
      if (!f.banner) continue;
      for (const c of [...f.banner.cloth, f.banner.band, f.banner.emblem]) expect(isPaletteName(c), c).toBe(true);
      for (let i = 0; i < 6; i++) {
        const b = lampBanner(f, i);
        expect(f.banner.cloth).toContain(b.cloth);
        expect(b.emblem).not.toBe(b.cloth);
        expect(b.mark).toBe(f.snow ? 'flake' : 'crest');
      }
    }
    const mid = SQUARE_FESTIVALS.find((f) => f.season === 'midwinter')!;
    expect(mid.banner).toBeDefined();
    expect(lampBanner(mid, 0).cloth).not.toBe(lampBanner(mid, 1).cloth);
  });

  it('a festival without banner data keeps the plain banners', () => {
    expect(lampBanner({ snow: true }, 1)).toEqual(lampBanner(null, 1));
  });
});
