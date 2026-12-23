import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCameraRig } from '../core/cameraRig.ts';
import { pourShot } from './pourShot.ts';

const me = { x: 10, y: 0, z: 5 };
const tap = { x: 10, y: 2, z: 6 };
const run = (guest: { x: number; y: number; z: number } | null, zoom = 0.64) => {
  const rig = createCameraRig({ x: 8, z: 8 });
  rig.setSize(360, 780);
  rig.setBounds(16, 12, 3);
  rig.zoomBy(zoom);
  const here = { at: { x: me.x, z: me.z }, hold: false };
  const frames = (on: boolean): void => {
    for (let i = 0; i < 180; i++) {
      rig.setShot(on ? pourShot({ key: 1, me, tap, guest, w: 360, h: 780, cut: false }) : null);
      rig.update(1 / 60, null, undefined, here);
    }
  };
  return { rig, frames };
};

describe('the camera while you pour', () => {
  it('comes closer with you, the tap and a near guest in the picture, and goes back after it', () => {
    const { rig, frames } = run({ x: 7, y: 1.6, z: 7 });
    frames(true);
    expect(rig.camera.zoom).toBeGreaterThan(0.72);
    for (const p of [me, tap, { x: 7, y: 1.6, z: 7 }]) {
      const s = rig.toScreen(new THREE.Vector3(p.x, p.y, p.z));
      expect(s.x).toBeGreaterThan(20);
      expect(s.x).toBeLessThan(340);
      expect(s.y).toBeGreaterThan(110);
      expect(s.y).toBeLessThan(640);
    }
    frames(false);
    expect(rig.camera.zoom).toBeCloseTo(0.64, 2);
  });
  it('a guest across the hall never pulls the view out', () => {
    const { rig, frames } = run({ x: -8, y: 1.6, z: 16 }, 0.9);
    frames(true);
    expect(rig.camera.zoom).toBeGreaterThan(0.9);
  });
  it('a zoom by the player wins', () => {
    const { rig, frames } = run(null);
    frames(true);
    rig.zoomBy(0.6 / rig.camera.zoom);
    frames(true);
    expect(rig.camera.zoom).toBeCloseTo(0.6, 2);
  });
});
