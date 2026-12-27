import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ScoutCache, WALL, WallScout } from './panWall3d.ts';
import { PAN } from './panShot.ts';

const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  m.position.set(x, y, z);
  return m;
};
/** A kitchen wall with its inner face at z -0.5 and a timber post on it; the range stands at the origin. */
const room = (...more: THREE.Mesh[]): THREE.Group => {
  const g = new THREE.Group().add(box(8, 2.3, 0.2, 0, 1.15, -0.6), box(0.14, 2.3, 0.08, 0.48, 1.15, -0.46), ...more);
  g.updateMatrixWorld(true);
  return g;
};
const AT = new THREE.Vector3();
const FRONT = { x: 0, z: 1 };
const bareWall = (r: THREE.Object3D, at: THREE.Vector3, front: { x: number; z: number }): number | null => new WallScout(r, at, front).depth();

describe('the wall behind the pan', () => {
  it('hangs on the bare wall behind the range, timbers and all', () => {
    expect(bareWall(room(), AT, FRONT)).toBeCloseTo(0.5, 5);
  });
  it('stays away where a window, a piece of the player or no wall is', () => {
    expect(bareWall(room(box(0.7, 0.6, 0.24, -0.5, 1.9, -0.4)), AT, FRONT)).toBeNull();
    expect(bareWall(room(), new THREE.Vector3(0, 0, 3), FRONT)).toBeNull();
    expect(bareWall(room(), AT, { x: 0, z: -1 })).toBeNull();
    expect(bareWall(room(), new THREE.Vector3(3.5, 0, 0), FRONT)).toBeNull(); // the wall ends beside it
  });
  it('looks again after building, so a newly hung piece keeps the shelf away', () => {
    const scouts = new ScoutCache();
    const g = room();
    const look = (items: object): number | null => scouts.at(1, items, () => new WallScout(g, AT, FRONT)).depth();
    const before: unknown[] = [];
    expect(look(before)).toBeCloseTo(0.5, 5);
    g.add(box(0.7, 0.6, 0.24, -0.5, 1.9, -0.4));
    g.updateMatrixWorld(true);
    expect(look(before)).toBeCloseTo(0.5, 5); // nothing built: the look is kept
    expect(look([])).toBeNull();
  });
  it('the shelf hangs clear over the pan and under the beam', () => {
    expect(WALL.shelf.y - 0.06).toBeGreaterThan(PAN.rim + 0.25);
    expect(WALL.shelf.y + 0.38).toBeLessThan(WALL.top);
  });
});
