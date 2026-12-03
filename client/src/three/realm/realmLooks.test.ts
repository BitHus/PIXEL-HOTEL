// R4: every gen 2 terrain kind draws its own colour (not the dirt / stone / planks it breaks as), and the grass top stands off the tree crowns.
import { describe, expect, it } from 'vitest';
import { REALM_GEN2_KINDS } from '@pixel-hotel/shared';
import { GEN2_COLORS, kindColors, rgb } from './realmLooks.ts';

const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

describe('realm looks (R4)', () => {
  it('sand, path, tilled, moss, heath, cobble and fence have their own top colour', () => {
    const dirt = kindColors('t:dirt').top;
    const stone = kindColors('t:stone').top;
    for (const k of Object.keys(GEN2_COLORS)) {
      expect(kindColors(k)).toBe(GEN2_COLORS[k]);
      expect(dist(kindColors(k).top, dirt), k).toBeGreaterThan(0.04);
      expect(dist(kindColors(k).top, stone), k).toBeGreaterThan(0.04);
    }
    // Every gen 2 kind that aliases to a block has a look (planks, thatch, brick, clay use their block look).
    for (const k of REALM_GEN2_KINDS) expect(kindColors(k)).toBeDefined();
  });
  it('the grass top is further from the crown highlight (lime) than before', () => {
    expect(dist(kindColors('grass').top, rgb('lime'))).toBeGreaterThan(0.06);
  });
});
