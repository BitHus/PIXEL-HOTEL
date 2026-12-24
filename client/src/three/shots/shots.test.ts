// The sums of model-shot and anim-shot: they may not call a good model bad, or miss a planted fault.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { deepest, depthIn, partsOf, poseGap, snapshot, standing } from './animMaths.ts';
import { colours, crop, cutOut, iou, solid } from './shotMaths.ts';

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial());
  m.position.set(x, y, z);
  return m;
};
const joint = (name: string, ...o: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  g.name = name;
  if (o.length) g.add(...o);
  return g;
};

describe('anim-shot', () => {
  it('a planted foot stands still, a dragged one slides', () => {
    const foot = joint('foot', box(0.2, 0.1, 0.3, 0, 0.05, 0));
    const root = joint('body', foot);
    new THREE.Group().add(root);
    const parts = partsOf(root);
    const at = (z: number, footZ: number) => {
      root.position.z = z;
      foot.position.z = footZ;
      root.updateMatrixWorld(true);
      return snapshot(parts, root, 0);
    };
    expect(standing(at(0, 0), at(0.1, -0.1), 0)).toBeCloseTo(0);
    expect(standing(at(0, 0), at(0.1, 0), 0)).toBeCloseTo(0.1);
    expect(poseGap(at(0, 0), at(0.5, 0))).toBeCloseTo(0); // the walk itself is no change of pose
  });
  it('sees how deep a hand sits in the body, not the arm that hangs on it', () => {
    const hand = joint('hand', box(0.1, 0.1, 0.1));
    const arm = joint('arm', box(0.1, 0.4, 0.1), hand);
    const body = joint('body', box(1, 1, 1), arm);
    arm.position.x = 0.5;
    new THREE.Group().add(body);
    const look = (x: number) => {
      hand.position.x = x;
      body.updateMatrixWorld(true);
      return deepest(snapshot(partsOf(body), body, 0), partsOf(body));
    };
    expect(look(0.3).size).toBe(0);
    const inside = look(-0.2);
    expect([...inside.keys()]).toEqual(['hand in body']);
    expect(inside.get('hand in body')).toBeCloseTo(0.25, 1);
  });
  it('overlapping shells count as one body', () => {
    const two = joint('two', box(1, 1, 1), box(1, 1, 1, 0.5));
    new THREE.Group().add(two);
    const s = snapshot(partsOf(two), two, 0);
    const tri = s.parts[0]!;
    const solidOf = { tri, box: new THREE.Box3().setFromArray(tri as unknown as number[]) };
    expect(depthIn(new THREE.Vector3(0.25, 0, 0), solidOf)).toBeGreaterThan(0.2);
    expect(depthIn(new THREE.Vector3(1.4, 0, 0), solidOf)).toBe(0);
  });
});

describe('model-shot', () => {
  const W = 60;
  const paper = (draw: (x: number, y: number) => readonly [number, number, number] | null) => {
    const data = new Uint8Array(W * 40 * 4).fill(245);
    for (let y = 0; y < 40; y++) for (let x = 0; x < W; x++) draw(x, y)?.forEach((v, k) => (data[(y * W + x) * 4 + k] = v));
    return { data, width: W, height: 40 };
  };
  it('cuts the views off the paper: white inside an outline stays, the floor line goes', () => {
    const wood = [120, 70, 30] as const;
    const p = paper((x, y) => {
      const [u, v] = [x % 30, y];
      if (y === 34 && x > 2 && x < 57) return [150, 150, 150];
      if (u < 5 || u > 20 || v < 5 || v > 34) return null;
      return u > 8 && u < 17 && v > 9 && v < 20 ? null : u > 8 && u < 17 && v > 25 ? null : wood; // a white panel, and a gap between two legs
    });
    const views = cutOut(p, 2);
    expect(views).toHaveLength(2);
    const m = views[0]!;
    expect([m.x, m.y, m.w]).toEqual([5, 5, 16]);
    expect(m.on[10 * m.w + 8]).toBe(1); // the white panel
    expect(m.on[25 * m.w + 8]).toBe(0); // between the legs
  });
  it('overlap: the same outline at another size is 1, a narrower one is its share', () => {
    const block = (w: number, h: number) => crop(new Uint8Array(w * h).fill(1), w, h);
    expect(iou(block(40, 80), block(20, 40), false).iou).toBeGreaterThan(0.97);
    expect(iou(block(40, 80), block(20, 80), false).iou).toBeCloseTo(0.5, 1);
    const ring = block(9, 9);
    ring.on[40] = 0;
    expect(solid(ring).on[40]).toBe(1);
  });
  it('colours: one brown is one material and all glow; wood, iron and red cloth are three', () => {
    const many = (c: readonly [number, number, number], n: number) => Array.from({ length: n }, () => c);
    const brown = colours(many([170, 110, 60], 50));
    expect(brown.tones).toHaveLength(1);
    expect(brown.warm).toBe(1);
    const chair = colours([...many([150, 105, 60], 50), ...many([60, 80, 95], 20), ...many([170, 30, 45], 30)]);
    expect(chair.tones).toHaveLength(3);
    expect(chair.close).toBeNull();
    expect(colours([...many([158, 113, 70], 50), ...many([193, 159, 117], 50)]).close).not.toBeNull();
  });
});
