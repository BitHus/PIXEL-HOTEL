import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CUSTOMER_WALK_SPEED, HOTEL_WALK_SPEED } from '../../../../shared/src/config.ts';
import { Character } from '../character.ts';
import { lookOf } from './look3d.ts';
import { guestLook } from '@pixel-hotel/shared';
import { ACTION_MS, CAST_POSE_MS, type Gesture } from './pose3d.ts';
import { HELD_TIP } from './held3d.ts';
import type { HeldId } from './look3d.ts';
import { BLOCKY } from './blocky/proportions.ts';

const DT = 1 / 60;
const V = new THREE.Vector3();

function doll(speed = HOTEL_WALK_SPEED): Character {
  const look = lookOf(guestLook(3));
  delete look.hat;
  delete look.held;
  const c = new Character(look, { x: 0, y: 0 }, speed, 1);
  c.update(DT, 1);
  return c;
}

/** Every vertex of the body that hangs on this bone, now, in the world. */
function points(c: Character, bone: string): THREE.Vector3[] {
  c.root.updateMatrixWorld(true);
  const out: THREE.Vector3[] = [];
  c.root.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    const i = o.skeleton.bones.findIndex((b) => b.name === bone);
    const [idx, pos] = [o.geometry.getAttribute('skinIndex'), o.geometry.getAttribute('position')];
    for (let v = 0; v < pos.count; v++) if (idx.getX(v) === i) out.push(o.applyBoneTransform(v, V.fromBufferAttribute(pos, v)).clone().applyMatrix4(o.matrixWorld));
  });
  if (!out.length) throw new Error(`nothing hangs on ${bone}`);
  return out;
}
const low = (p: readonly THREE.Vector3[]): number => Math.min(...p.map((v) => v.y));

describe('the doll walks', () => {
  for (const speed of [HOTEL_WALK_SPEED, CUSTOMER_WALK_SPEED]) {
    it(`at ${speed} px/s: no boot under the floor and the standing boot stays on its spot`, () => {
      const c = doll(speed);
      c.walk([{ x: 0, y: 0 }, { x: 0, y: 1e5 }]);
      let t = 1;
      for (let i = 0; i < 90; i++) c.update(DT, (t += DT));
      let [slid, way, floor] = [0, 0, 1];
      let before: { L: THREE.Vector3[]; R: THREE.Vector3[] } | null = null;
      for (let i = 0; i < 80; i++) {
        c.update(DT, (t += DT));
        const now = { L: points(c, 'shinL'), R: points(c, 'shinR') };
        floor = Math.min(floor, low(now.L), low(now.R));
        way += (speed / 32) * DT;
        if (before) {
          // The lowest point of the boot that stands: how far it went since the last frame.
          const side = low(now.L) < low(now.R) ? 'L' : 'R';
          const k = now[side].reduce((m, v, j) => (v.y < now[side][m]!.y ? j : m), 0);
          if (now[side][k]!.y < 0.01 && before[side][k]!.y < 0.01) slid += Math.abs(now[side][k]!.z - before[side][k]!.z);
        }
        before = now;
      }
      expect(floor).toBeGreaterThan(-0.015);
      expect(slid / way).toBeLessThan(0.25);
    });
  }
});

describe('a blow or a cast', () => {
  const plays: readonly [Gesture, HeldId, number][] = [
    ['slash1', 'sword', ACTION_MS.slash1], ['slash2', 'sword', ACTION_MS.slash2], ['slash3', 'sword', ACTION_MS.slash3],
    ['chop', 'pickaxe', ACTION_MS.chop], ['chop', 'axe', ACTION_MS.chop], ['chop', 'pickaxe_steel', ACTION_MS.chop], ['chop', 'axe_steel', ACTION_MS.chop], ['chop', 'shovel_steel', ACTION_MS.chop], ['cast', 'rod', CAST_POSE_MS],
  ];
  for (const [move, tool, ms] of plays) {
    it(`${move} with the ${tool} stays above the floor and out of the head`, () => {
      const c = doll();
      const base = tool.split('_')[0] as HeldId; // the hand holds 'pickaxe', the shape is the tier's
      c.setToolShapes({ [base]: tool });
      c.hold(base);
      let t = 1;
      for (let i = 0; i < 60; i++) c.update(DT, (t += DT));
      c.gesture(move, ms);
      const head = c.root.getObjectByName('head')!;
      const held = c.root.getObjectByName('handR')!.children.find((o) => !(o instanceof THREE.Bone))!;
      for (let i = 0; i < (ms / 1000) * 60 + 10; i++) {
        c.update(DT, (t += DT));
        c.root.updateMatrixWorld(true);
        const parts = points(c, 'handR');
        held.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const pos = (o.geometry as THREE.BufferGeometry).getAttribute('position');
          for (let v = 0; v < pos.count; v++) parts.push(new THREE.Vector3().fromBufferAttribute(pos, v).applyMatrix4(o.matrixWorld));
        });
        expect(low(parts), `floor, frame ${i}`).toBeGreaterThan(-0.02);
        for (const v of parts) {
          const h = head.worldToLocal(v);
          const deep = Math.min(BLOCKY.headW / 2 - Math.abs(h.x), BLOCKY.headD / 2 - Math.abs(h.z), h.y, BLOCKY.headH - h.y);
          expect(deep, `head, frame ${i}`).toBeLessThan(0.08); // a box round the head: its corners are rounded;
        }
      }
    });
  }
  it('the rod has a tip for the line', () => {
    const c = doll();
    c.hold('rod', true);
    expect(c.root.getObjectByName(HELD_TIP)).toBeTruthy();
  });
});

describe('at the tap', () => {
  for (const left of [false, true]) {
    it(`the ${left ? 'left' : 'right'} hand works the lever, clear of the head, and the boots stay on the floor`, () => {
      const c = doll();
      c.left = left;
      c.gesture('pour');
      const head = c.root.getObjectByName('head')!;
      const [own, other] = left ? ['handL', 'handR'] : ['handR', 'handL'];
      const y = (n: string): number => c.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3()).y;
      let t = 1;
      let up = 0;
      for (let i = 0; i < 120; i++) {
        c.pull = i > 60 ? 1 : 0;
        c.update(DT, (t += DT));
        for (const v of [...points(c, own), ...points(c, other)]) {
          const h = head.worldToLocal(v);
          expect(Math.min(BLOCKY.headW / 2 - Math.abs(h.x), BLOCKY.headD / 2 - Math.abs(h.z), h.y, BLOCKY.headH - h.y), `head, frame ${i}`).toBeLessThan(0.08);
        }
        if (i === 60) up = y(own);
      }
      expect(up).toBeGreaterThan(y(other) + 0.15);
      expect(y(own)).toBeLessThan(up - 0.05);
      expect(Math.abs(low([...points(c, 'shinL'), ...points(c, 'shinR')]))).toBeLessThan(0.02);
    });
  }
});

describe('seated', () => {
  it('a skirt lies down round the hips and does not hang through the seat', () => {
    const c = doll();
    c.setLook({ ...c.look, top: 't_shirt', bottoms: 'bell_skirt' });
    let t = 1;
    c.update(DT, t);
    const tall = (): number => { const y = points(c, 'skirt').map((v) => v.y); return Math.max(...y) - Math.min(...y); };
    const stands = tall();
    c.sit({ x: 0, y: 0 }, 0, 0.525);
    for (let i = 0; i < 80; i++) c.update(DT, (t += DT));
    expect(tall()).toBeLessThan(stands * 0.75);
    expect(low(points(c, 'skirt'))).toBeGreaterThan(0.42);
  });
});
