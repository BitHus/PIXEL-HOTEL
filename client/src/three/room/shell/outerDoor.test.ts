// BIG-TAV-3: the tavern's oak front door stays inside its frame (the door zone, under the wall top), its lantern within a hanging lamp's
// depth, and the Midwinter wreath shows only with the season on and the front wall standing.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildOuterDoor, buildOuterStep, DOOR_HALF, DOOR_WREATH } from './outerDoor.ts';
import { wreathParts, wreathShown } from '../../tavern/doorWreath3d.ts';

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

  it('the wreath hangs on the door face, between the jambs, under its nail', () => {
    const g = new THREE.Group();
    wreathParts(g, DOOR_WREATH.y, DOOR_WREATH.out, DOOR_WREATH.r, DOOR_WREATH.nailY);
    const b = bounds(g);
    expect(b.min.x).toBeGreaterThan(-DOOR_HALF);
    expect(b.max.x).toBeLessThan(DOOR_HALF);
    expect(b.max.y).toBeLessThanOrEqual(DOOR_WREATH.nailY + 0.03);
    expect(b.min.y).toBeGreaterThan(0.75); // above the ring pulls
    expect(b.min.z).toBeGreaterThan(0);
  });

  it('the wreath shows only with the season on, the tavern shown and the front wall up', () => {
    expect(wreathShown(true, true, 1)).toBe(true);
    expect(wreathShown(false, true, 1)).toBe(false);
    expect(wreathShown(true, false, 1)).toBe(false);
    expect(wreathShown(true, true, 0.12)).toBe(false);
  });
});
