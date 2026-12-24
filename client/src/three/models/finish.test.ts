import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FINISH_MATS, finishMaterial, finishObject, finishParts, finishTexel, type FinishPart } from './finish.ts';

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): FinishPart => {
  const geo = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position!.count * 3).fill(0.5), 3));
  return { geo, mat: 'wood' };
};
const area = (g: THREE.BufferGeometry): number => {
  const p = g.attributes.position!;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let s = 0;
  for (let i = 0; i < p.count; i += 3) s += b.fromBufferAttribute(p, i + 1).sub(a.fromBufferAttribute(p, i)).cross(c.fromBufferAttribute(p, i + 2).sub(a)).length() / 2;
  return s;
};
/** Mean colour of the corners that `pick` takes. */
const light = (g: THREE.BufferGeometry, pick: (x: number, y: number, z: number, ny: number) => boolean): number => {
  const [p, n, c] = [g.attributes.position!, g.attributes.normal!, g.attributes.color!];
  let s = 0;
  let k = 0;
  for (let i = 0; i < p.count; i++) if (pick(p.getX(i), p.getY(i), p.getZ(i), n.getY(i))) { s += c.getX(i); k++; }
  return s / k;
};

describe('finish: the shared last step of a code-built model', () => {
  it('every pattern tiles, stays in range and is calm on average', () => {
    for (const l of Object.values(FINISH_MATS)) {
      let sum = 0;
      for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) {
        const [t, g] = finishTexel(l, x, y);
        sum += t;
        expect(t).toBeGreaterThan(0.05);
        expect(t).toBeLessThan(2);
        expect(g).toBeGreaterThanOrEqual(0);
        expect(g).toBeLessThanOrEqual(1);
      }
      expect(sum / 4096).toBeGreaterThan(0.8);
      expect(sum / 4096).toBeLessThan(1.2);
    }
  });

  it('a crack between two things is darker than the open side, and cutting the net leaves no crack in it', () => {
    const slab = box(2, 0.2, 2, 0, 0.6, 0);
    const post = box(0.3, 0.6, 0.3, 0, 1, 0);
    const before = area(slab.geo.toNonIndexed());
    finishParts([slab, post], { foot: 0, budget: 400 });
    const top = (x: number, z: number): number => Math.hypot(x, z);
    const inner = light(slab.geo, (x, _y, z, ny) => ny > 0.9 && top(x, z) < 0.1);
    const outer = light(slab.geo, (x, _y, z, ny) => ny > 0.9 && top(x, z) > 1);
    expect(inner).toBeLessThan(outer * 0.8);
    expect(area(slab.geo)).toBeCloseTo(before, 3);
    // Every side of a triangle is shared by exactly two: a side cut on one triangle only would show as an odd one.
    const p = slab.geo.attributes.position!;
    const key = (i: number): string => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join();
    const sides = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      const k = [key(i), key(i % 3 === 2 ? i - 2 : i + 1)].sort().join('|');
      sides.set(k, (sides.get(k) ?? 0) + 1);
    }
    expect([...sides.values()].every((n) => n === 2)).toBe(true);
    expect(p.count / 3).toBeGreaterThan(12);
    expect((p.count + post.geo.attributes.position!.count) / 3).toBeLessThanOrEqual(400);
  });

  it('the grain lies in the part itself: moving the part does not move the pattern on it', () => {
    const uv = (m: THREE.Matrix4): number[] => {
      const b = box(0.3, 1, 0.1);
      finishParts([{ ...b, place: m }], { foot: 0, budget: 0 });
      const f = b.geo.attributes.aFin!;
      return [f.getX(1) - f.getX(0), f.getY(1) - f.getY(0), f.getX(2) - f.getX(0), f.getY(2) - f.getY(0)];
    };
    const still = uv(new THREE.Matrix4());
    uv(new THREE.Matrix4().makeRotationZ(1).setPosition(3, 1, 2)).forEach((v, i) => expect(v).toBeCloseTo(still[i]!, 5));
  });

  it('knows its own outer edges, and is the same every time', () => {
    const make = (): THREE.BufferGeometry => {
      const b = box(1, 1, 1, 0, 0.5, 0);
      finishParts([b]);
      return b.geo;
    };
    const g = make();
    const e = g.attributes.aEdge!;
    for (let i = 0; i < e.count; i++) expect(Math.min(e.getX(i), e.getY(i), e.getZ(i), e.getW(i))).toBeLessThanOrEqual(0.5);
    expect(Array.from(make().attributes.color!.array)).toEqual(Array.from(g.attributes.color!.array));
  });

  it('finishObject takes any built model: plain meshes get the shared material, glass and what matOf skips stay as they were', () => {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ transparent: true }));
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1, 8), new THREE.MeshStandardMaterial({ color: '#a06030' }));
    finishObject(new THREE.Group().add(glass, lamp, wood), { matOf: (m) => (m === lamp ? null : 'wood') });
    expect(wood.material).toBe(finishMaterial());
    expect(glass.material).not.toBe(finishMaterial());
    expect(lamp.material).not.toBe(finishMaterial());
    for (const a of ['aFin', 'aEdge', 'aCoat', 'aLamp', 'color']) expect(Array.from(wood.geometry.attributes[a]!.array).every(Number.isFinite), a).toBe(true);
  });
});
