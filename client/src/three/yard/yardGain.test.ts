import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { townTarget } from '../square/townNight3d.ts';
import { FADE, fadeOf, yardGain, yardSky } from './yard3d.ts';

const hemi = new THREE.HemisphereLight('#7f7a98', '#46302a', 1.5);
const moon = new THREE.DirectionalLight('#8f9ce8', 0.85);
const at = (h: number, snow = true): THREE.Color => yardGain(townTarget(true, h, snow), hemi, moon);

describe('the land outside a room follows the clock (play test 25 Dec: noon on the square, night round the tavern)', () => {
  it('night keeps the approved look: nothing is multiplied', () => {
    for (const h of [0, 3, 22, 23.9]) expect(at(h).toArray()).toEqual([1, 1, 1]);
  });
  it('noon is clearly lighter, dusk lies between', () => {
    for (const snow of [true, false]) {
      const [noon, dusk] = [at(12, snow), at(19.5, snow)];
      expect(noon.r).toBeGreaterThan(1.8);
      expect(noon.r).toBeGreaterThan(dusk.r);
      expect(dusk.r).toBeGreaterThan(1);
    }
  });
  it('a room without land round it, or the stage on day, keeps its own sky', () => {
    const bare = { group: new THREE.Group() };
    expect(yardSky(bare, true)).toBeNull();
    const yard = new THREE.Group();
    yard.name = 'yard';
    bare.group.add(yard);
    expect(yardSky(bare, false)).toBeNull();
  });
});

describe('where the land melts into the sky', () => {
  it('stays as it was round the first tavern and every smaller room, and moves out with a bigger one', () => {
    for (const [w, h] of [[18, 16], [18, 14], [18, 12]] as const) expect(fadeOf(w, h)).toEqual([...FADE]);
    const [from, gone] = fadeOf(26, 20);
    expect(from).toBeCloseTo(FADE[0] + Math.hypot(26, 20) / 2 - Math.hypot(18, 16) / 2);
    expect(gone - from).toBeCloseTo(FADE[1] - FADE[0]);
  });
});
