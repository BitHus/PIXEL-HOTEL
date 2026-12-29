// The mine's giant toad: as high as a doll, off the floor only in its leap, down on the rule's moment, and every pose stays whole.
import * as THREE from 'three';
import { beforeAll, expect, it } from 'vitest';
import { readBeast } from '../animals/beastRig.testkit.ts';
import { createMob, type MobPose } from '../mobs/createMob.ts';
import { HIT, type MobBuilder } from '../mobs/mobKit.ts';
import { GUARDIAN_SCALE } from './mineGuardian.ts';
import { toadLeap, toadSkin } from './toadSkin.ts';

let skin: MobBuilder;
beforeAll(async () => {
  skin = toadSkin(await readBeast('giant-toad'));
});
function box(p: MobPose, frames = 30): THREE.Box3 {
  const m = createMob('giant_toad', {}, skin);
  m.root.scale.setScalar(GUARDIAN_SCALE);
  for (let i = 0; i < frames; i++) m.update({ ...p, t: 1 + i / 60 });
  m.root.updateMatrixWorld(true);
  const out = new THREE.Box3();
  const v = new THREE.Vector3();
  m.root.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) for (let i = 0; i < o.geometry.getAttribute('position').count; i++) out.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld));
  });
  m.dispose();
  return out;
}

it('stands about as high as the doll and a cell wide, feet on the floor', () => {
  const b = box({ t: 0 });
  expect(b.min.y).toBeCloseTo(0, 1);
  expect(b.max.y).toBeGreaterThan(1.1);
  expect(b.max.y).toBeLessThan(1.6);
  expect(b.max.x - b.min.x).toBeLessThan(1.4);
});

it('leaps at the end of the warning and is down when the blow counts', () => {
  expect([toadLeap(0, 0), toadLeap(0.5, 0), toadLeap(1, 0), toadLeap(0, HIT), toadLeap(0, 1)]).toEqual([0, 0, 1, 0, 0]);
  expect(box({ t: 0, windup: 1 }).min.y).toBeGreaterThan(0.3);
  expect(box({ t: 0, windup: 0.5 }).max.y).toBeLessThan(box({ t: 0 }).max.y);
});

it('stays whole in every state', () => {
  for (const p of [{ move: 1 }, { windup: 0.3 }, { windup: 0.95 }, { strike: 0.15 }, { strike: 0.5 }, { hurt: 0.5 }, { dazed: 1 }, { death: 0.5 }, { death: 1 }]) {
    const b = box({ t: 0, ...p });
    expect(Number.isFinite(b.min.y) && Number.isFinite(b.max.y), JSON.stringify(p)).toBe(true);
    expect(b.max.y - b.min.y, JSON.stringify(p)).toBeLessThan(2.4);
  }
});
