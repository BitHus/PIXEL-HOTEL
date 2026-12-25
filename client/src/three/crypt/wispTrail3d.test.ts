import * as THREE from 'three';
import { expect, it } from 'vitest';
import { newRun } from '@pixel-hotel/shared';
import { WispTrail3d } from './wispTrail3d.ts';

it('the race hint waits while a fight is on and comes back after it', () => {
  let text = '';
  const wisps = new WispTrail3d(new THREE.Scene(), (t) => { text = t; });
  const r = newRun({ seed: 15, xp: 0, gear: [], potions: 1, life: true, mobs: true, dodge: true });
  wisps.reset(r);
  const seen = new Set(r.map.blocks.map((_, i) => i));
  wisps.draw(r, seen, true);
  expect(text).toBe('Catch 3 wisps in 25 s');
  wisps.draw(r, seen, true, true);
  expect(text).toBe('');
  wisps.draw(r, seen, true);
  expect(text).toBe('Catch 3 wisps in 25 s');
});
