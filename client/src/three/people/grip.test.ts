// GRIP 27 DEC (owner: "none of the tools are held properly"): everything a hand can hold has ONE grip point (held3d.ts GRIP) and there is ONE hand
// anchor (blocky/attach.ts PALM). This holds them together, for every thing and every tier, in everything a doll does with it.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLOTHING, guestLook } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { BlockyBuilder } from './blocky/builder.ts';
import { PALM } from './blocky/attach.ts';
import { buildBlocky } from './blocky/figure.ts';
import { BLOCKY } from './blocky/proportions.ts';
import { fistOf, GRIP, heldModel, lowRestOf, lowTrial } from './held3d.ts';
import { lookOf, type HeldId, type Look } from './look3d.ts';
import { strikeTiming } from './strike.ts';
import { ACTION_MS, WORN_HOLDS, type Gesture } from './pose3d.ts';
import { ANVIL, STAND, STAND_YAW } from '../square/stallMarks.ts';

const DT = 1 / 60;
const IDS = Object.keys(GRIP) as HeldId[];
const palm = new THREE.Vector3(...PALM);
/** The round of a closed mitten: a handle's skin lies inside it. */
const FIST_R = 0.1;

/** How far the nearest skin of a mesh is from the palm. */
function reach(geo: THREE.BufferGeometry, m: THREE.Matrix4, at: THREE.Vector3): number {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.getAttribute('position');
  const tri = new THREE.Triangle();
  const p = new THREE.Vector3();
  let best = Infinity;
  for (let i = 0; i + 2 < pos.count; i += 3) {
    tri.a.fromBufferAttribute(pos, i).applyMatrix4(m);
    tri.b.fromBufferAttribute(pos, i + 1).applyMatrix4(m);
    tri.c.fromBufferAttribute(pos, i + 2).applyMatrix4(m);
    best = Math.min(best, tri.closestPointToPoint(at, p).distanceTo(at));
  }
  return best;
}
function modelReach(o: THREE.Object3D): number {
  o.updateMatrixWorld(true);
  let best = Infinity;
  o.traverse((c) => { if (c instanceof THREE.Mesh) best = Math.min(best, reach(c.geometry as THREE.BufferGeometry, c.matrixWorld, palm)); });
  return best;
}
const plainLook = (): Look => {
  const look = lookOf(guestLook(3));
  delete look.hat;
  delete look.held;
  delete look.hand;
  return look;
};
interface Doll { c: Character; held: THREE.Object3D; run: (s: number, each?: () => void) => void }
function doll(id: HeldId): Doll {
  const c = new Character(plainLook(), { x: 0, y: 0 }, 100, 1);
  // the hand holds 'pickaxe'; the steel one is only its shape, as in the game
  const base = /^(pickaxe|axe|shovel|rod|ladle|lantern)_/.exec(id)?.[1] as HeldId | undefined;
  if (base) c.setToolShapes({ [base]: id });
  c.hold(base ?? id);
  let t = 1;
  const run = (s: number, each?: () => void): void => {
    for (let i = 0; i < s * 60; i++) {
      c.update(DT, (t += DT));
      c.root.updateMatrixWorld(true);
      each?.();
    }
  };
  run(1);
  return { c, held: c.root.getObjectByName('handR')!.children.find((o) => !(o instanceof THREE.Bone))!, run };
}
/** How deep the thing sits in the rounded head (0 = beside it). */
function inHead({ c, held }: Doll): number {
  const head = c.root.getObjectByName('head')!;
  const r = BLOCKY.headR;
  const v = new THREE.Vector3();
  let deep = 0;
  held.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const at = (o.geometry as THREE.BufferGeometry).getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      head.worldToLocal(v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld));
      const q = [Math.abs(v.x) - BLOCKY.headW / 2 + r, Math.abs(v.y - BLOCKY.headH / 2) - BLOCKY.headH / 2 + r, Math.abs(v.z) - BLOCKY.headD / 2 + r];
      deep = Math.max(deep, r - Math.hypot(...q.map((k) => Math.max(0, k))) - Math.min(0, Math.max(...q)));
    }
  });
  return deep;
}

describe('one grip point per thing, one hand anchor', () => {
  it('the fist closes round the thing itself, not beside it', () => {
    const bad = IDS.map((id) => [id, modelReach(heldModel(id))] as const).filter(([, d]) => d > FIST_R).map(([id, d]) => `${id} ${d.toFixed(3)}`);
    expect(bad).toEqual([]);
  });

  it('nothing moves the thing off the palm: standing, walking, waving, seated', () => {
    for (const id of IDS) {
      const d = doll(id);
      const hand = d.c.root.getObjectByName('handR')!;
      const a = new THREE.Vector3();
      // the point of the thing that lies in the palm: its grip, or at rest its rest grip (held3d.ts LowRest.at)
      const at = lowRestOf(id)?.at ?? new THREE.Vector3();
      const on = (): void => {
        expect(d.held.worldToLocal(hand.localToWorld(a.copy(palm))).distanceTo(at), id).toBeLessThan(1e-4);
        expect(hand.scale.x * d.held.scale.x, id).toBeCloseTo(1, 4);
        expect(hand.scale.x, id).toBeCloseTo(fistOf(d.c.held), 4);
      };
      on();
      for (const g of ['wave', 'punch', 'talk'] as const) {
        d.c.gesture(g);
        d.run(0.5, on);
      }
      d.c.gesture(null);
      d.c.walk([{ x: 0, y: 0 }, { x: 0, y: 1e5 }]);
      d.run(0.6, on);
      d.c.sit(d.c.pos, 0, 0.45);
      d.run(1, () => { on(); if (id !== 'knitting') expect(inHead(d), `${id} seated`).toBeLessThan(0.06); });
    }
  });

  it('a full hand keeps its hold and stays out of the head, whatever the other hand does', () => {
    const bad: string[] = [];
    for (const id of IDS) {
      if (id === 'knitting') continue; // small, in the lap; no arm of its own
      const d = doll(id);
      for (const g of [null, 'wave', 'punch', 'talk', 'point', 'call'] as (Gesture | null)[]) {
        d.c.gesture(g);
        let deep = 0;
        d.run(0.7, () => { deep = Math.max(deep, inHead(d)); });
        if (deep > 0.06) bad.push(`${id} ${g} ${deep.toFixed(3)}`);
      }
    }
    expect(bad).toEqual([]);
  }, 60_000);

  it('the hafted tools are about three quarters of the doll', () => {
    const tall = BLOCKY.hipY + BLOCKY.torsoH + BLOCKY.headH;
    for (const id of IDS.filter((i) => /^(pickaxe|axe|shovel)/.test(i))) {
      const m = heldModel(id);
      m.rotation.set(0, 0, 0);
      const long = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).y / tall;
      expect(long, id).toBeGreaterThan(0.5);
      expect(long, id).toBeLessThan(0.9);
    }
  });

  /** Highest and lowest point of the thing (world), and how deep it is in the skirt and trunk (a box round the doll). */
  const span = (d: Doll): { top: number; low: number; body: number } => {
    const o = { top: -Infinity, low: Infinity, body: 0 };
    const v = new THREE.Vector3();
    const chest = d.c.root.getObjectByName('chest')!;
    const hand = d.held.getWorldPosition(new THREE.Vector3());
    d.held.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      const at = (m.geometry as THREE.BufferGeometry).getAttribute('position');
      for (let i = 0; i < at.count; i++) {
        v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld);
        o.top = Math.max(o.top, v.y);
        o.low = Math.min(o.low, v.y);
        if (v.distanceTo(hand) < 0.16) continue;
        chest.worldToLocal(v);
        if (v.y < BLOCKY.torsoH && v.y > -0.6) o.body = Math.max(o.body, Math.min(BLOCKY.torsoW / 2 - Math.abs(v.x), BLOCKY.torsoD / 2 - Math.abs(v.z)));
      }
    });
    return o;
  };
  /** REST 27 DEC (owner: "your arm beside you and the axe pointing forward"). */
  const restsLow = (id: HeldId, move: Gesture): void => {
    const d = doll(id);
    const bone = (n: string): THREE.Vector3 => d.c.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
    const hand = d.c.root.getObjectByName('handR')!;
    const { at, stay } = lowRestOf(id)!;
    const inPalm = (): THREE.Vector3 => d.held.worldToLocal(hand.localToWorld(palm.clone()));
    const resting = (): void => {
      const s = span(d);
      const tool = new THREE.Vector3(0, 1, 0).transformDirection(d.held.matrixWorld);
      const front = new THREE.Vector3(0, 0, 1).transformDirection(d.c.root.matrixWorld);
      expect(inPalm().distanceTo(at), `${id} in its rest grip`).toBeLessThan(1e-4);
      expect(tool.dot(front), `${id} points ahead`).toBeGreaterThan(0.9);
      expect(Math.abs(tool.y), `${id} about level`).toBeLessThan(0.35);
      expect(s.low, `${id} off the floor`).toBeGreaterThan(0.01);
      expect(s.top, `${id} below the eyes`).toBeLessThan(bone('head').y + 0.15);
      expect(s.body, `${id} clear of the body`).toBeLessThan(0.02);
      const arm = bone('armR').sub(bone('handR'));
      expect(arm.y / arm.length(), `${id} the arm hangs`).toBeGreaterThan(0.87);
    };
    d.run(0.5, resting);
    d.c.walk([{ x: 0, y: 0 }, { x: 0, y: 1e5 }]);
    d.run(1.2, resting);
    // the free hand waves, this one stays as it was
    d.c.stop();
    d.c.gesture('wave');
    d.run(0.5);
    resting();
    // the hand slides to the working grip inside the wind-up, the tool goes up in front of the body, and down again without a jump
    d.c.gesture(null);
    d.run(0.5);
    const tip = new THREE.Vector3();
    let was: THREE.Vector3 | null = null;
    let up = false;
    const hits = strikeTiming(400).hitMs;
    let t = 0;
    d.c.gesture(move, 400);
    d.run(0.4, () => {
      up ||= span(d).top > bone('head').y + 0.2;
      // the broad pick of the townsfolk dips for one frame in the hit itself, as before
      if (!id.endsWith('_lite') || t < hits - 20) expect(span(d).low, `${id} through the floor on the way`).toBeGreaterThan(-0.03);
      expect(inHead(d), `${id} clear of the head on the way`).toBeLessThan(0.06);
      if ((t += DT * 1000) >= hits) expect(inPalm().length(), `${id} strikes from its working grip`).toBeLessThan(1e-4);
    });
    expect(up, `${id} raised to work`).toBe(true);
    let jump = 0;
    d.run(stay + 1.5, () => {
      d.held.localToWorld(tip.set(0, 0.7, 0));
      if (was) jump = Math.max(jump, tip.distanceTo(was));
      was = tip.clone();
      expect(inHead(d), `${id} clear of the head on the way down`).toBeLessThan(0.06);
    });
    expect(jump, `${id} lowered smoothly`).toBeLessThan(0.16);
    resting();
  };
  it('at rest the arm hangs and the pickaxe, axe or shovel points ahead, about level; up only to work', () => {
    for (const id of IDS.filter((i) => /^(pickaxe|axe|shovel)/.test(i))) restsLow(id, 'chop');
  });
  it('the sword on trial (?rest=sword) keeps the same rules', () => {
    lowTrial.add('sword');
    try {
      for (const id of ['sword', 'fight_sword', 'fight_sword_copper', 'fight_sword_iron', 'fight_sword_mithril'] as const) restsLow(id, 'slash1');
    } finally {
      lowTrial.delete('sword');
    }
  });

  it('THE FORGE 27 DEC: from where the doll stands every blow lands on the bar on the anvil, clear of the head; at rest the hammer hangs by the leg', () => {
    const d = doll('hammer');
    const s = span(d);
    expect(s.low).toBeGreaterThan(0.02);
    expect(s.top).toBeLessThan(d.c.root.getObjectByName('head')!.getWorldPosition(new THREE.Vector3()).y);
    expect(s.body).toBeLessThan(0.02);
    d.c.gesture('hammer');
    let deep = 0;
    let high = 0;
    const lands: THREE.Vector3[] = [];
    const v = new THREE.Vector3();
    const watch = (): void => {
      deep = Math.max(deep, inHead(d));
      high = Math.max(high, span(d).top);
    };
    const hit = Math.ceil((strikeTiming(ACTION_MS.hammer).hitMs / 1000) * 60) / 60; // the frame it is seen on
    for (let blow = 0; blow < 3; blow++) {
      d.run(hit, watch);
      // the head of the hammer only: the last third of it
      let low = new THREE.Vector3(0, 9, 0);
      d.held.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        const at = (m.geometry as THREE.BufferGeometry).getAttribute('position');
        for (let i = 0; i < at.count; i++) if (at.getY(i) > 0.2 && v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld).y < low.y) low = v.clone();
      });
      lands.push(low);
      d.run(ACTION_MS.hammer / 1000 - hit, watch);
    }
    expect(deep).toBeLessThan(0.06);
    expect(high, 'raised as high as the head').toBeGreaterThan(1.2);
    // seen from the doll, looking along STAND_YAW: how far ahead and how far to the hammer's side the anvil lies
    const bar = new THREE.Vector3(-STAND[0], 0, -STAND[1]).applyAxisAngle(new THREE.Vector3(0, 1, 0), -STAND_YAW);
    for (const p of lands) {
      expect(Math.abs(p.y - ANVIL.top - 0.04), `lands at ${p.y.toFixed(2)}`).toBeLessThan(0.08);
      expect(Math.hypot(p.x - bar.x, p.z - bar.z), `lands ${p.x.toFixed(2)} ${p.z.toFixed(2)}, the bar is at ${bar.x.toFixed(2)} ${bar.z.toFixed(2)}`).toBeLessThan(0.16);
    }
  });

  it('hands needed elsewhere: the tool is out of sight at the tap, at the stove and with the tray, and comes back', () => {
    const d = doll('pickaxe');
    for (const g of ['pour', 'stir', 'holdup'] as const) {
      d.c.gesture(g);
      expect(d.held.visible, g).toBe(false);
      d.c.gesture(null);
      expect(d.held.visible, g).toBe(true);
    }
    const ladle = doll('ladle');
    ladle.c.gesture('stir');
    expect(ladle.held.visible).toBe(true);
  });

  it('the hand pieces of the wardrobe: each has a stance, goes through the left fist and stands still in it while the arm moves', () => {
    const ids = CLOTHING.filter((c) => c.slot === 'hand').map((c) => c.id);
    expect(ids.filter((id) => !WORN_HOLDS[id])).toEqual([]);
    const plain = new BlockyBuilder(BLOCKY);
    buildBlocky(plain, plainLook());
    const far: string[] = [];
    for (const id of ids) {
      const f = new BlockyBuilder(BLOCKY);
      buildBlocky(f, { ...plainLook(), hand: id });
      const own = f.pieces.slice(plain.pieces.length).filter((p) => p.bone === 'handL');
      const near = Math.min(...own.map((p) => reach(p.geo, p.m, palm)));
      if (near > 0.075) far.push(`${id} ${near.toFixed(3)}`);
      const c = new Character({ ...plainLook(), hand: id }, { x: 0, y: 0 }, 100, 1);
      let t = 1;
      const hand = c.root.getObjectByName('handL')!;
      const chest = c.root.getObjectByName('chest')!;
      const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(...WORN_HOLDS[id]!.turn));
      const [q, p] = [new THREE.Quaternion(), new THREE.Quaternion()];
      c.walk([{ x: 0, y: 0 }, { x: 0, y: 1e5 }]);
      for (let i = 0; i < 90; i++) {
        if (i === 60) c.gesture('wave');
        c.update(DT, (t += DT));
        c.root.updateMatrixWorld(true);
        expect(chest.getWorldQuaternion(p).invert().multiply(hand.getWorldQuaternion(q)).angleTo(want), id).toBeLessThan(0.05);
      }
    }
    expect(far).toEqual([]);
  });
});
