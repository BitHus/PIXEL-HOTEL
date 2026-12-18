import { describe, expect, it } from 'vitest';
import { basePaletteOf } from './grid.ts';
import { compactRealmPalette } from './paletteCompact.ts';

// SPLICE TREE S4 engine part: unused land kinds leave the palette on load (only once it is near full), chunks are renumbered.
describe('realm palette compaction', () => {
  const base = basePaletteOf(2);
  const n = base.length;
  const letter = (i: number): string => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'[i]!;

  it('keeps the save exactly as written while the palette is far from full', () => {
    const realm = { gen: 2, palette: [...base, 'dirt', 'stone'], chunks: { '0,0': `.5${letter(n + 1)}2` } };
    expect(compactRealmPalette(realm)).toBe(realm);
  });

  it('drops kinds no chunk names (never base or t: kinds) and renumbers the chunks', () => {
    const realm = { gen: 2, palette: [...base, 'dirt', 't:granite', 'stone'], chunks: { '0,0': `.5${letter(n + 2)}2.3`, '1,0': `${letter(1)}4` } };
    const out = compactRealmPalette(realm, 0);
    expect(out.palette).toEqual([...base, 't:granite', 'stone']);
    expect(out.chunks).toEqual({ '0,0': `.5${letter(n + 1)}2.3`, '1,0': `${letter(1)}4` });
    expect(compactRealmPalette(out, 0)).toBe(out);
  });
});
