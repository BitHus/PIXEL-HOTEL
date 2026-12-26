// HOTEL 13 DEC: the lean twin takes only what can never be seen, and its shadow stand-ins keep the outline.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DOWN_CULL_NY, LEAN_SUN, mergeInto, SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { instance } from './common.ts';
import { cullInside, hiddenIn, keepTriangles, type LeanPart, leanLook, leanShadow, partShadow, SHADOW_MIN_PART, solidOf, solidsOf } from './leanTwin.ts';

const solid = new THREE.MeshStandardMaterial();
const seeThrough = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5 });
const at = (x: number, y: number, z: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(x, y, z);
const tris = (g: THREE.BufferGeometry | null): number => (g ? (g.index ? g.index.count : g.attributes.position!.count) / 3 : 0);
const placed = (geo: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry => (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
const part = (geo: THREE.BufferGeometry, m = new THREE.Matrix4(), material: THREE.Material = solid): LeanPart => ({ geo, matrix: m, material });

describe('HOTEL 13 DEC lean twin (models/leanTwin.ts)', () => {
  it('a part sunk whole into another solid goes; the solid itself and a part resting ON it stay', () => {
    const big = part(new THREE.BoxGeometry(1, 1, 1));
    const sunk = part(new THREE.BoxGeometry(0.4, 0.4, 0.4), at(0, 0.1, 0));
    const resting = part(new THREE.BoxGeometry(0.4, 0.2, 0.4), at(0, 0.6, 0)); // its bottom face lies ON the big box's top: seen at the edges? no, but not inside
    const solids = solidsOf([big, sunk, resting]);
    expect(cullInside(placed(sunk.geo, sunk.matrix), solids)!.attributes.position!.count).toBe(0);
    expect(cullInside(placed(big.geo, big.matrix), solids)).toBeNull();
    expect(cullInside(placed(resting.geo, resting.matrix), solids)).toBeNull();
  });

  it('see-through, open and cut parts hide nothing', () => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    expect(solidOf(box, new THREE.Matrix4(), seeThrough)).toBeNull();
    expect(solidOf(new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, true), new THREE.Matrix4(), solid)).toBeNull();
    expect(solidOf(new THREE.SphereGeometry(0.5, 10, 7, 0, Math.PI), new THREE.Matrix4(), solid)).toBeNull();
    expect(solidOf(new THREE.TorusGeometry(0.5, 0.1), new THREE.Matrix4(), solid)).toBeNull();
    expect(solidOf(new RoundedBoxGeometry(1, 1, 1, 2, 0.1), new THREE.Matrix4(), solid)).not.toBeNull();
  });

  it('a solid is its FACETED mesh: a point on a facet is outside, a point just under it inside', () => {
    const ball = new THREE.SphereGeometry(0.5, 10, 7);
    const s = solidOf(ball, new THREE.Matrix4(), solid)!;
    const pos = ball.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) expect(s.inside(v.fromBufferAttribute(pos, i))).toBe(false);
    expect(s.inside(new THREE.Vector3(0, 0, 0))).toBe(true);
    expect(s.inside(new THREE.Vector3(0.4, 0, 0))).toBe(true);
    // The rounded box's chamfer: the ideal round corner bulges past the facets, the solid does not.
    const rb = new RoundedBoxGeometry(1, 1, 1, 1, 0.2);
    const r = solidOf(rb, new THREE.Matrix4(), solid)!;
    expect(r.inside(new THREE.Vector3(0.44, 0.44, 0))).toBe(false);
    expect(r.inside(new THREE.Vector3(0.3, 0.3, 0.3))).toBe(true);
  });

  it('the quick no by box (FIRST LOAD 3) never changes an answer', () => {
    const turned = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.4, 0.9, 0.2)).setPosition(0.2, 0.1, -0.1);
    const parts = [new RoundedBoxGeometry(0.6, 0.4, 0.3, 2, 0.05), new THREE.CylinderGeometry(0.2, 0.3, 0.7, 9), new THREE.IcosahedronGeometry(0.35, 1)].map((g) => solidOf(g, turned, solid)!);
    const boxless = parts.map(({ inv, inside }) => ({ inv, inside }));
    const p = (i: number, k: number): number => (((i * 7919 + k * 104729) % 997) / 997 - 0.5) * 1.2;
    let hits = 0;
    for (let i = 0; i < 3000; i++) {
      const a = new THREE.Vector3(p(i, 1), p(i, 2), p(i, 3));
      const [b, c] = [a.clone().addScalar(0.03), a.clone().add(new THREE.Vector3(0.04, 0, 0))];
      const got = hiddenIn(parts, a, b, c);
      expect(got).toBe(hiddenIn(boxless, a, b, c));
      if (got) hits++;
    }
    expect(hits).toBeGreaterThan(20);
  });

  it('two balls sunk into each other: every facet taken is wholly inside the union (sampled finely), none of the outside goes', () => {
    const a = part(new THREE.SphereGeometry(0.3, 10, 7), at(-0.1, 0, 0));
    const b = part(new THREE.SphereGeometry(0.3, 10, 7), at(0.1, 0, 0));
    const solids = solidsOf([a, b]);
    const geo = placed(a.geo, a.matrix);
    const kept = cullInside(geo, solids)!;
    expect(kept).not.toBeNull();
    expect(tris(kept)).toBeLessThan(tris(geo));
    expect(tris(kept)).toBeGreaterThan(tris(geo) / 3);
    // Every taken facet: its points are inside b (a's own facets are its surface; only b can hide them).
    const keptKeys = new Set<string>();
    const kp = kept.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < kp.count; i += 3) keptKeys.add([0, 1, 2].map((k) => `${kp.getX(i + k).toFixed(5)},${kp.getY(i + k).toFixed(5)},${kp.getZ(i + k).toFixed(5)}`).join('|'));
    const p = geo.attributes.position as THREE.BufferAttribute;
    const centreB = new THREE.Vector3(0.1, 0, 0);
    const [x, y, z, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let taken = 0;
    for (let i = 0; i < p.count; i += 3) {
      const key = [0, 1, 2].map((k) => `${p.getX(i + k).toFixed(5)},${p.getY(i + k).toFixed(5)},${p.getZ(i + k).toFixed(5)}`).join('|');
      if (keptKeys.has(key)) continue;
      taken++;
      x.fromBufferAttribute(p, i);
      y.fromBufferAttribute(p, i + 1);
      z.fromBufferAttribute(p, i + 2);
      for (const [u, w] of [[1 / 3, 1 / 3], [0.5, 0.5], [0.5, 0], [0, 0.5], [0.8, 0.1]] as const) {
        c.set(0, 0, 0).addScaledVector(x, 1 - u - w).addScaledVector(y, u).addScaledVector(z, w);
        expect(c.distanceTo(centreB)).toBeLessThan(0.3);
      }
    }
    expect(taken).toBeGreaterThan(0);
    expect(hiddenIn(solids, new THREE.Vector3(-0.39, 0, 0), new THREE.Vector3(-0.38, 0.01, 0), new THREE.Vector3(-0.38, 0, 0.01))).toBe(false);
  });

  it('part shadows: a box casts 12 triangles, a ball 20, a thin rod 6 sides; tiny parts and flat floor parts cast nothing', () => {
    const cluster = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.clone();
    expect(tris(partShadow(part(new RoundedBoxGeometry(0.5, 0.5, 0.5, 2, 0.05)), cluster))).toBe(12);
    expect(tris(partShadow(part(new THREE.SphereGeometry(0.3, 10, 7)), cluster))).toBe(20);
    expect(tris(partShadow(part(new THREE.CylinderGeometry(0.05, 0.05, 1, 12)), cluster))).toBe(6 * 4);
    expect(partShadow(part(new THREE.BoxGeometry(SHADOW_MIN_PART * 0.9, 0.02, 0.02)), cluster)).toBeNull();
    expect(partShadow(part(new THREE.BoxGeometry(2, 0.02, 1), at(0, 0.01, 0)), cluster)).toBeNull(); // a rug
    expect(partShadow(part(new THREE.BoxGeometry(2, 0.02, 1), at(0, 0.8, 0)), cluster)).not.toBeNull(); // a table top
    expect(partShadow(part(new THREE.BoxGeometry(1, 1, 1), new THREE.Matrix4(), seeThrough), cluster)).toBeNull();
  });

  it('a baked model registers its parts: the lean look is never bigger than the lite look and its shadow is part by part', () => {
    const g = instance('lean-test:planter', (raw) => {
      raw.add(new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.5, 0.8, 2, 0.08), solid).translateY(0.25));
      for (const [x, z] of [[0, 0], [0.15, 0.1], [-0.15, 0.1]] as const) raw.add(new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 7), solid).translateX(x).translateY(0.7).translateZ(z));
    });
    const mesh = g.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh;
    const lite = (mesh.geometry.userData.lite as THREE.BufferGeometry | undefined) ?? mesh.geometry;
    const lean = leanLook(mesh.geometry)!;
    expect(tris(lean)).toBeLessThan(tris(lite));
    expect(tris(leanShadow(mesh.geometry, (x) => x)!)).toBeLessThanOrEqual(12 + 3 * 20);
  });

  it('a lean merge drops down-facing faces and the shadow faces turned to the sun; a lite merge keeps them', () => {
    const make = (): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), solid);
      m.castShadow = true;
      m.position.set(0, 0.5, 0);
      return m;
    };
    const count = (into: THREE.Group, proxy: boolean): number => {
      let n = 0;
      into.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.layers.isEnabled(SHADOW_ONLY_LAYER) === proxy) n += tris((o as THREE.Mesh).geometry);
      });
      return n;
    };
    const lite = new THREE.Group();
    const a = make();
    lite.add(a);
    mergeInto([a], lite, { lite: true });
    const lean = new THREE.Group();
    const b = make();
    lean.add(b);
    mergeInto([b], lean, { lean: true });
    lite.remove(a);
    lean.remove(b);
    expect(count(lite, false)).toBe(12);
    expect(count(lean, false)).toBe(10); // the bottom (never seen from above at the fixed tilt)
    expect(count(lite, true)).toBe(12);
    // The sun is up, west and south: the top, west and south faces turn to it; the map is drawn from the other three (6 triangles).
    expect(count(lean, true)).toBe(6);
    expect(LEAN_SUN.y).toBeGreaterThan(0);
    expect(DOWN_CULL_NY).toBeLessThan(-0.86);
  });

  it('keepTriangles keeps every attribute in step', () => {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const out = keepTriangles(g, (a, b, c) => a.y + b.y + c.y > -1.4)!;
    for (const name of Object.keys(g.attributes)) expect(out.attributes[name]!.count).toBe(out.attributes.position!.count);
    expect(tris(out)).toBe(10);
    expect(keepTriangles(g, () => true)).toBeNull();
  });
});
