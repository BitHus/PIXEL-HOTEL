import { describe, expect, it } from 'vitest';
import { TOWN } from '../square.ts';
import { ROOF_HUES, roofHue } from './roofs.ts';

/** OKLab lightness and chroma of a hex colour. */
function look(hex: string): { L: number; C: number } {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, C: Math.hypot(1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s) };
}

describe('the roof family', () => {
  it('every hue is equally dark and about equally muted', () => {
    for (const [k, h] of Object.entries(ROOF_HUES)) {
      expect(look(h).L, k).toBeCloseTo(0.5, 1.7);
      expect(look(h).C, k).toBeGreaterThan(0.045);
      expect(look(h).C, k).toBeLessThan(0.1);
    }
  });
  it('the town names its hues itself and wears all four; an older name still gets one', () => {
    for (const b of TOWN.buildings) expect(b.roof in ROOF_HUES, b.name).toBe(true);
    expect(new Set(TOWN.buildings.map((b) => b.roof)).size).toBe(4);
    expect(roofHue('crimson')).toBe('brick');
    expect(roofHue('dusk')).toBe('slate');
  });
});
