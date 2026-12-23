import { describe, expect, it } from 'vitest';
import { CATCH_TYPES } from '@pixel-hotel/shared';
import { fishLookOf } from '../fx/fishCharms3d.ts';
import { shadowOutline, type Pt } from './fishShape.ts';

const cross = (a: Pt, b: Pt, c: Pt): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const RARE = CATCH_TYPES.filter((c) => c.kind === 'fish' && c.rank !== 'common');
const width = (id: string): number => Math.max(...shadowOutline(fishLookOf(id)).map((p) => p[1]));

describe('a rare fish has its own shadow', () => {
  it('one clean outline, one unit long, that never crosses itself', () => {
    for (const f of RARE) {
      const o = shadowOutline(fishLookOf(f.id));
      const xs = o.map((p) => p[0]);
      expect(Math.max(...xs), f.id).toBeCloseTo(0.5);
      expect(Math.min(...xs), f.id).toBeCloseTo(-0.5);
      for (let i = 0; i < o.length; i++)
        for (let j = i + 2; j < o.length; j++) {
          if (i === 0 && j === o.length - 1) continue;
          const [a, b, c, d] = [o[i]!, o[(i + 1) % o.length]!, o[j]!, o[(j + 1) % o.length]!];
          expect(cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0, `${f.id} ${i} ${j}`).toBe(false);
        }
    }
  });
  it('only the eel has no fish look; the lake\'s rare fish all differ', () => {
    expect(RARE.filter((f) => !fishLookOf(f.id)).map((f) => f.id)).toEqual(['moonscale_eel']);
    const lake = RARE.filter((f) => !f.only).map((f) => JSON.stringify(shadowOutline(fishLookOf(f.id))));
    expect(new Set(lake).size).toBe(lake.length);
    expect(width('lantern_carp')).toBeGreaterThan(width('stripe_pike') * 1.3);
  });
});
