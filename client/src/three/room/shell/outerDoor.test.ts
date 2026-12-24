// BIG-TAV-3: the tavern's oak front door stays inside its frame (the door zone, under the wall top), its lantern within a hanging lamp's
// depth.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildOuterDoor, buildOuterStep, DOOR_HALF } from './outerDoor.ts';

const bounds = (o: THREE.Object3D): THREE.Box3 => {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o);
};

describe('BIG-TAV-3 tavern outer door', () => {
  const glass = new THREE.MeshStandardMaterial();
  const front = new THREE.Group();
  const lamps = new THREE.Group();
  buildOuterDoor(front, lamps, 5, 10, glass);

  it('the door stays within the two door cells, on the floor and under the wall top (2.3, its beam to 2.33)', () => {
    const b = bounds(front);
    expect(b.min.x).toBeGreaterThanOrEqual(5 - 1.16); // the plinths sit in the wall's line, past the zone edge
    expect(b.max.x).toBeLessThanOrEqual(5 + 1.16);
    expect(b.min.y).toBeGreaterThanOrEqual(-1e-6);
    expect(b.max.y).toBeLessThanOrEqual(2.34);
    // Into the room (smaller z) no further than the jambs' plinths and the ring pulls; out no further than the wall's body and plinths.
    expect(b.min.z).toBeGreaterThan(10 - 0.15);
    expect(b.max.z).toBeLessThan(10 + 0.3);
    expect(DOOR_HALF * 2).toBeLessThan(2);
  });

  it('the lantern hangs inside the room, at most 0.5 out from the wall and under the wall top', () => {
    const b = bounds(lamps);
    expect(b.min.z).toBeGreaterThan(10 - 0.5);
    expect(b.max.z).toBeLessThanOrEqual(10);
    expect(b.max.y).toBeLessThanOrEqual(2.3);
    expect(b.min.y).toBeGreaterThan(1.6); // over a doll's head (1.36)
  });

  it('the stair runs from the floor down to the grass, outside the room', () => {
    const stat = new THREE.Group();
    buildOuterStep(stat, 5, 10);
    const b = bounds(stat);
    expect(b.min.z).toBeGreaterThanOrEqual(10 - 1e-6);
    expect(b.max.y).toBeLessThanOrEqual(0.03);
    expect(b.min.y).toBeGreaterThanOrEqual(-0.66);
  });

});
