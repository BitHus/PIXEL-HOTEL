import { Color } from 'three';
import { expect, it } from 'vitest';
import { DRINK_TYPES } from '@pixel-hotel/shared';
import { itemColor } from '../core/itemColor.ts';
import { lit } from './pourColor.ts';

it('a brown ale is amber in the glass, and no drink is dark', () => {
  const amber = new Color(lit('#b86f50')).getHSL({ h: 0, s: 0, l: 0 });
  expect(amber.h * 360).toBeCloseTo(36, 0);
  for (const { id } of DRINK_TYPES) if (new Color(itemColor(id)).getHSL({ h: 0, s: 0, l: 0 }).s >= 0.12) expect(new Color(lit(itemColor(id))).getHSL({ h: 0, s: 0, l: 0 }).l, id).toBeGreaterThan(0.44);
});
