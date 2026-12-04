// FIXLIST S-4: the held sword stands up at the side (it pointed down into the floor); the slash starts and ends in that hold.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { poseFor, SWORD_HOLD, type Joint, type PoseIn } from './pose3d.ts';
import { SWORD_GRIP } from './held3d.ts';

const q = (j: Joint): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(j.x, j.y, j.z));
/** The blade direction in the chest's frame (+y up, +z the figure's front, +x the sword arm's side): arm, forearm, hand, grip. */
const blade = (p: ReturnType<typeof poseFor>): THREE.Vector3 =>
  new THREE.Vector3(0, 1, 0).applyQuaternion(q(p.rot.armR).multiply(q(p.rot.foreR)).multiply(q(p.rot.handR)).multiply(q({ x: SWORD_GRIP, y: 0, z: 0 })));

describe('sword hold', () => {
  const base: PoseIn = { state: 'idle', gesture: null, carry: false, phase: 0, t: 0, seed: 1, walkMix: 0, sword: true };

  it('idle and walking: the blade points up, forward and a little out (never down, never across the head)', () => {
    for (const walkMix of [0, 1]) {
      for (let i = 0; i < 16; i++) {
        const d = blade(poseFor({ ...base, state: walkMix ? 'walk' : 'idle', walkMix, phase: (i / 16) * Math.PI * 2, t: i * 0.1 }));
        expect(d.y).toBeGreaterThan(0.6);
        expect(d.z).toBeGreaterThan(0.3);
        expect(d.x).toBeGreaterThan(0);
      }
    }
  });

  it('the old hanging arm pointed the blade down (the bug)', () => {
    const d = blade(poseFor({ ...base, sword: false }));
    expect(d.y).toBeLessThan(0);
  });

  it('the slash starts and ends in the hold (no pop to a hanging blade)', () => {
    for (const gt of [0, 0.25999]) {
      const p = poseFor({ ...base, gesture: 'swing', gt, gdur: 0.26 });
      expect(p.rot.handR.x).toBeCloseTo(SWORD_HOLD.handR[0], 3);
      expect(p.rot.handR.z).toBeCloseTo(SWORD_HOLD.handR[2], 3);
    }
  });
});
