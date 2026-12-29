// CLOTHES FIT (24 Dec, doll D): what a sheet shows and a triangle count does not. Every piece of clothing hangs together with the doll (nothing
// floats), nothing on the back or in the face runs through the head, and a face piece lies ON the round head.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLOTHING } from '@pixel-hotel/shared';
import { roleLook } from '../roles3d.ts';
import type { Look } from '../look3d.ts';
import { BONE_INDEX } from '../rig3d.ts';
import { BlockyBuilder, makeBlockyBones } from './builder.ts';
import { buildBlocky } from './figure.ts';
import { DOLLS, HEAD_BOTTOM } from './proportions.ts';

// DOLL=E npx vitest run ...: the same check on the trial body (what a refit has to mend)
const P = process.env.DOLL === 'D' ? DOLLS.D : DOLLS.E;
const FIELD = { top: 'top', bottoms: 'bottoms', hat: 'hat', outer: 'outer', back: 'back', hand: 'hand', face: 'face', shoes: 'shoesStyle' } as const;
const plain = (): Look => ({ ...roleLook('waiter'), top: 't_shirt', bottoms: 'trousers', hat: undefined, outer: undefined, held: undefined, apron: false });
const ids = (slot: keyof typeof FIELD): string[] => CLOTHING.filter((c) => c.slot === slot).map((c) => c.id);
const bones = makeBlockyBones(P);
bones[0]!.updateMatrixWorld(true);
const headY = bones[BONE_INDEX.head]!.matrixWorld.elements[13]!;

interface Cloud { bone: string; kind: string; color: string; pts: THREE.Vector3[]; box: THREE.Box3 }
/** Every part of a look as points over its triangles (0.03 apart), standing at rest. */
function clouds(L: Look): Cloud[] {
  const f = new BlockyBuilder(P);
  buildBlocky(f, L);
  return f.pieces.map((p) => {
    const m = new THREE.Matrix4().multiplyMatrices(bones[BONE_INDEX[p.bone]]!.matrixWorld, p.m);
    const pos = (p.geo.index ? p.geo.toNonIndexed() : p.geo).getAttribute('position'); // doll E's cloth shares its corners
    const pts: THREE.Vector3[] = [];
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i).applyMatrix4(m);
      b.fromBufferAttribute(pos, i + 1).applyMatrix4(m);
      c.fromBufferAttribute(pos, i + 2).applyMatrix4(m);
      const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.03));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) pts.push(new THREE.Vector3().addScaledVector(a, 1 - (u + v) / n).addScaledVector(b, u / n).addScaledVector(c, v / n));
    }
    return { bone: p.bone, kind: p.kind, color: p.color, pts, box: new THREE.Box3().setFromPoints(pts) };
  });
}
/** How deep a point (world) sits in the round head box: under 0 = inside. */
export function headDepth(v: THREE.Vector3): number {
  const r = P.headR;
  const q = [Math.abs(v.x) - P.headW / 2 + r, Math.abs(v.y - headY - HEAD_BOTTOM - P.headH / 2) - P.headH / 2 + r, Math.abs(v.z) - P.headD / 2 + r];
  return Math.hypot(...q.map((k) => Math.max(0, k))) + Math.min(0, Math.max(...q)) - r;
}
const touch = (a: Cloud, b: Cloud, d: number): boolean => {
  if (!a.box.clone().expandByScalar(d).intersectsBox(b.box)) return false;
  const near = b.box.clone().expandByScalar(d);
  const far = a.box.clone().expandByScalar(d);
  const pa = a.pts.filter((p) => near.containsPoint(p));
  const pb = b.pts.filter((p) => far.containsPoint(p));
  return pa.some((p) => pb.some((q) => p.distanceToSquared(q) < d * d));
};
/** The parts that hang on nothing: no chain of touching parts leads to the doll. */
function loose(L: Look): string[] {
  const all = clouds(L).filter((c) => !['spark', 'ember'].includes(c.kind) && !/^(eyes|mouth|brow)/.test(c.bone));
  const on = [all[0]!];
  let rest = all.slice(1);
  for (let k = 0; k < on.length; k++) {
    const next = rest.filter((c) => touch(on[k]!, c, 0.028));
    on.push(...next);
    rest = rest.filter((c) => !next.includes(c));
  }
  return rest.map((c) => `${c.color}@${c.bone}`);
}
const own = (id: string, slot: keyof typeof FIELD): Cloud[] => {
  const n = new BlockyBuilder(P);
  buildBlocky(n, plain());
  return clouds({ ...plain(), [FIELD[slot]]: id }).slice(n.pieces.length);
};

describe('clothes fit the live doll (E)', () => {
  it('nothing floats: every part of every piece hangs on the doll', () => {
    const bad: string[] = [];
    for (const slot of Object.keys(FIELD) as (keyof typeof FIELD)[]) for (const id of ids(slot)) {
      const l = loose({ ...plain(), [FIELD[slot]]: id });
      // the four little clouds round the level 100 mantle are drawn loose on its sheet (owner's pick, 27 Dec)
      if (id === 'hearthkeeper_mantle' && l.join(' ') === Array(4).fill('white@hips').join(' ')) continue;
      if (l.length) bad.push(`${slot} ${id}: ${l.join(' ')}`);
    }
    expect(bad).toEqual([]);
  }, 120_000);

  it('nothing worn on the back, the shoulders or in the hand runs through the head (what the chin hides does not count)', () => {
    const bad: string[] = [];
    for (const slot of ['back', 'outer', 'hand'] as const) for (const id of ids(slot)) {
      let deep = 0;
      for (const c of own(id, slot)) if (c.kind !== 'spark' && c.kind !== 'ember') for (const p of c.pts) if (p.y > headY + 0.05) deep = Math.min(deep, headDepth(p));
      if (deep < -0.02) bad.push(`${slot} ${id} ${deep.toFixed(3)}`);
    }
    expect(bad).toEqual([]);
  });

  it('a face piece bends with the round head: what covers skin never sinks into it', () => {
    const bad: string[] = [];
    for (const id of ids('face')) for (const c of own(id, 'face')) {
      if (c.kind === 'spark') continue;
      const d = c.pts.map(headDepth);
      if (Math.max(...d) < 0.002) bad.push(`${id} ${c.color} ${Math.max(...d).toFixed(3)}`);
    }
    expect(bad).toEqual([]);
  });
});
