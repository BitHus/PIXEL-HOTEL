import { Color } from 'three';
import { expect, it } from 'vitest';
import { DRINK_TYPES } from '@pixel-hotel/shared';
import { itemColor } from '../core/itemColor.ts';
import { gaugeY, lit } from './pourGauge.ts';

it('a higher level stands higher in the glass and stays inside it', () => {
  expect(gaugeY(1)).toBeLessThan(gaugeY(0.5));
  expect(gaugeY(2)).toBe(gaugeY(1));
  expect(gaugeY(-1)).toBe(gaugeY(0));
});
it('a brown ale is amber in the glass, and no drink is dark', () => {
  const amber = new Color(lit('#b86f50')).getHSL({ h: 0, s: 0, l: 0 });
  expect(amber.h * 360).toBeCloseTo(36, 0);
  for (const { id } of DRINK_TYPES) if (new Color(itemColor(id)).getHSL({ h: 0, s: 0, l: 0 }).s >= 0.12) expect(new Color(lit(itemColor(id))).getHSL({ h: 0, s: 0, l: 0 }).l, id).toBeGreaterThan(0.44);
});
