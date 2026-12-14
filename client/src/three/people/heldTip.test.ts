// FISHING 14 Dec: the rod's tip marker sits at the far end of the pole (the fishing line leaves from it).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HELD_TIP, heldModel } from './held3d.ts';

describe('held rod tip', () => {
  it('marks the far end of the pole, out in front of and above the fist', () => {
    const rod = heldModel('rod');
    const tip = rod.getObjectByName(HELD_TIP);
    expect(tip).toBeDefined();
    const box = new THREE.Box3().setFromObject(rod);
    // The pole's end is the model's furthest point forward and up (within its thin radius).
    expect(Math.abs(tip!.position.z - box.max.z)).toBeLessThan(0.02);
    expect(Math.abs(tip!.position.y - box.max.y)).toBeLessThan(0.02);
    expect(tip!.position.z).toBeGreaterThan(0.8);
    expect(tip!.position.y).toBeGreaterThan(0.6);
  });

  it('only the rod has a tip; every clone keeps its own', () => {
    expect(heldModel('mug').getObjectByName(HELD_TIP)).toBeUndefined();
    const a = heldModel('rod').getObjectByName(HELD_TIP);
    const b = heldModel('rod').getObjectByName(HELD_TIP);
    expect(a).not.toBe(b);
  });
});
