import * as THREE from 'three';
import { expect, it } from 'vitest';
import { LAMPLIT } from './stage.ts';

const light = (c: string, k: number): number => {
  const { r, g, b } = new THREE.Color(c);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) * k;
};

// Owner 24 Dec: the tavern looked "as if the fluorescent tubes were on". Its sky and moon had become bright and near white (0.77 and 0.80 here).
it('the lamp-lit tavern is dusk: the candles light it, not the sky', () => {
  expect(light(LAMPLIT.sky, LAMPLIT.skyPower)).toBeLessThan(0.35);
  expect(light(LAMPLIT.moon, LAMPLIT.moonPower)).toBeLessThan(0.4);
  const lamp = new THREE.Color(LAMPLIT.lamp);
  expect(lamp.r).toBeGreaterThan(lamp.b * 3); // amber, not white
});
