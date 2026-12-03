import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PALETTE, PALETTE_NAMES } from '@pixel-hotel/shared';
import { GEM_ICON_SHAPE, GEM_ICON_SMALL, GEM_PINK, gemIconGeometry } from './gemIcon3d.ts';

const KEY = new THREE.Vector3(-1.7, 3, 1.1);
const hex = (n: string): string => PALETTE[PALETTE_NAMES.indexOf(n as never)]!;

describe('GEM R2 icon geometry', () => {
  const g = gemIconGeometry(0.35, KEY);
  const pos = g.getAttribute('position');
  const col = g.getAttribute('color');
  const tris = pos.count / 3;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

  it('every triangle winds outward (front faces outside: the first bake was inside-out)', () => {
    for (let t = 0; t < tris; t++) {
      a.fromBufferAttribute(pos, t * 3); b.fromBufferAttribute(pos, t * 3 + 1); c.fromBufferAttribute(pos, t * 3 + 2);
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3);
      expect(n.dot(mid)).toBeGreaterThan(0);
    }
  });

  it('uses only the blue ramp, and cyan stays a small share (2 of 8 crown facets)', () => {
    const seen = new Map<string, number>();
    const cc = new THREE.Color();
    for (let t = 0; t < tris; t++) {
      cc.fromBufferAttribute(col, t * 3);
      const h = `#${cc.getHexString()}`;
      seen.set(h, (seen.get(h) ?? 0) + 1);
    }
    const allowed = new Set([hex('navy'), hex('sky'), hex('cyan')]);
    for (const h of seen.keys()) expect(allowed.has(h), h).toBe(true);
    // a crown facet is a quad = 2 triangles
    expect(seen.get(hex('cyan'))).toBe(4);
  });

  it('is a chunky brilliant: 8 sides, table 55% of the width', () => {
    expect(GEM_ICON_SHAPE.sides).toBe(8);
    expect(GEM_ICON_SHAPE.table).toBeCloseTo(0.55);
  });
});

describe('GEM R3 small kite + ramps', () => {
  it('the small kite is 6-sided with a pointed tip, lit / mid / dark facets, outward faces', () => {
    const g = gemIconGeometry(0.35, KEY, { shape: GEM_ICON_SMALL });
    const pos = g.getAttribute('position');
    // per side: table tri + crown quad (2) + girdle quad (2) + pavilion tri = 6 triangles
    expect(pos.count / 3).toBe(GEM_ICON_SMALL.sides * 6);
    expect(GEM_ICON_SMALL.sides).toBe(6);
    expect(GEM_ICON_SMALL.culetR).toBe(0);
    let minY = Infinity;
    for (let i = 0; i < pos.count; i++) minY = Math.min(minY, pos.getY(i));
    expect(minY).toBeCloseTo(GEM_ICON_SMALL.culetY); // the tip is one point: a kite silhouette, not a flat-bottomed lens
    const seen = new Set<string>();
    const col = g.getAttribute('color');
    const cc = new THREE.Color();
    for (let i = 0; i < col.count; i++) seen.add(`#${cc.fromBufferAttribute(col, i).getHexString()}`);
    expect([...seen].sort()).toEqual([hex('navy'), hex('sky'), hex('cyan')].sort());
  });

  it('the pink material gem uses only plum / orchid / rose', () => {
    const g = gemIconGeometry(0.35, KEY, { ramp: GEM_PINK });
    const col = g.getAttribute('color');
    const cc = new THREE.Color();
    const allowed = new Set(['plum', 'orchid', 'rose'].map(hex));
    for (let i = 0; i < col.count; i++) expect(allowed.has(`#${cc.fromBufferAttribute(col, i).getHexString()}`)).toBe(true);
  });
});
