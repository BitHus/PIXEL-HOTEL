// Every seller's bubble shows its own wares (shopPicture.ts), never the coin pouch.
import { describe, expect, it } from 'vitest';
import { getStall, STALLS } from '@pixel-hotel/shared';
import { installFamilyIcons } from './familyIcons.ts';
import { bubblePx } from './cueBubble.ts';
import { CUE_ICON } from './nearCue.ts';
import { SELLER_WARES, sellerIcon, type SellerId } from './shopPicture.ts';

installFamilyIcons();

describe('the picture over a seller', () => {
  it('every stall has one, a real picture file, no two the same', () => {
    for (const s of STALLS) expect(SELLER_WARES[s.id], s.id).toBeTruthy();
    const urls = (Object.keys(SELLER_WARES) as SellerId[]).map((id) => {
      expect(sellerIcon(id).icon, id).toMatch(/\.png|^data:image\/png/);
      return sellerIcon(id).icon;
    });
    expect(new Set(urls).size).toBe(urls.length);
  });
  it('a stall that names its goods shows one of them, or a picture made for its bubble', () => {
    for (const s of STALLS) {
      const ware = SELLER_WARES[s.id];
      const ids = getStall(s.id)!.sells.flatMap((x) => ('ids' in x && x.kind === 'furniture' ? (x.ids ?? []) : [])) as string[];
      if (ids.length && !ware.startsWith('own:')) expect(ids, s.id).toContain(ware);
    }
  });
  it('the disc grows with the picture and is never smaller than it was', () => {
    expect([2, 3].map(bubblePx)).toEqual([44, 36]);
  });
  it('no seller falls back to a money pouch', () => {
    expect(CUE_ICON.shop).not.toMatch(/purse|coin/);
  });
});
