import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCameraRig } from './cameraRig.ts';

const free = { x: 40, y: 140, w: 280, h: 520 };
const after = (other: THREE.Vector3) => {
  const rig = createCameraRig({ x: 9, z: 8 });
  rig.setSize(360, 780);
  const own = new THREE.Vector3(9, 0, 8);
  rig.showPair([own], [other], free, 0.55);
  for (let i = 0; i < 180; i++) rig.update(1 / 60, null, undefined, { at: { x: 9, z: 8 }, hold: false });
  return { zoom: rig.camera.zoom, own: rig.toScreen(own), other: rig.toScreen(other) };
};
const inside = (p: { x: number; y: number }) => p.x > free.x - 3 && p.x < free.x + free.w + 3 && p.y > free.y - 3 && p.y < free.y + free.h + 3;

describe('showPair', () => {
  it('eases out until the player and the guest are both in view', () => {
    const r = after(new THREE.Vector3(14, 0, 4));
    expect(inside(r.own) && inside(r.other)).toBe(true);
    expect(r.zoom).toBeGreaterThanOrEqual(0.55);
  });
  it('comes closer only when asked, and never closer than both fit', () => {
    const zoomOf = (gx: number, closer?: number): number => {
      const rig = createCameraRig({ x: 9, z: 8 });
      rig.setSize(360, 780);
      rig.zoomBy(0.6);
      rig.showPair([new THREE.Vector3(9, 0, 8)], [new THREE.Vector3(gx, 0, 8)], free, 0.6, closer);
      return rig.zoomGoal;
    };
    expect(zoomOf(11)).toBeCloseTo(0.6);
    expect(zoomOf(11, 0.86)).toBeCloseTo(0.86);
    const far = zoomOf(20, 0.86);
    expect(far).toBeGreaterThanOrEqual(0.6);
    expect(far).toBeLessThan(0.86);
  });
  it('a guest too far away: the view stays as it was', () => {
    const r = after(new THREE.Vector3(34, 0, -16));
    expect(r.zoom).toBe(1);
    expect(r.own.x).toBeCloseTo(180, 0);
  });
});
