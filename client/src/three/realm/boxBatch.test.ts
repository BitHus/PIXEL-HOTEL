import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SOFT_BOX_TRIS, softBoxGeometry } from './boxBatch.ts';

describe('G2-2 soft box (boxBatch.ts)', () => {
  it('is a closed unit box with chamfered edges, every facet facing out, SOFT_BOX_TRIS triangles', () => {
    const g = softBoxGeometry();
    expect(g).toBe(softBoxGeometry()); // cached
    const pos = g.getAttribute('position');
    expect(pos.count / 3).toBe(SOFT_BOX_TRIS);
    const box = g.boundingBox!;
    expect(box.min.toArray()).toEqual([-0.5, -0.5, -0.5]);
    expect(box.max.toArray()).toEqual([0.5, 0.5, 0.5]);
    // Closed: every edge is shared by exactly two triangles, in opposite directions.
    const key = (i: number): string => [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => v.toFixed(4)).join(',');
    const edges = new Map<string, number>();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let t = 0; t < pos.count; t += 3) {
      for (let k = 0; k < 3; k++) {
        const e = `${key(t + k)}>${key(t + ((k + 1) % 3))}`;
        edges.set(e, (edges.get(e) ?? 0) + 1);
      }
      a.fromBufferAttribute(pos, t);
      b.fromBufferAttribute(pos, t + 1);
      c.fromBufferAttribute(pos, t + 2);
      const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
      expect(n.dot(a.clone().add(b).add(c))).toBeGreaterThan(0);
    }
    for (const [e, count] of edges) {
      expect(count, e).toBe(1);
      const [p, q] = e.split('>');
      expect(edges.get(`${q}>${p}`), e).toBe(1);
    }
  });
});
