import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PALETTE_NAMES } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import {
  TREE_ART_KINDS, TREE_STAGES, TREE_TRI_BUDGET, treeArtKind, treeGeometry, treeLeafColors, treeLook, treeMaterial, treeMatrix, treeVariation,
} from './trees.ts';

/** Linear vertex colour -> palette name (exact match after the sRGB round trip), or null. */
const byHex = new Map(PALETTE_NAMES.map((n) => [new THREE.Color(hex(n)).getHexString(), n]));
function paletteOf(r: number, g: number, b: number): string | null {
  return byHex.get(new THREE.Color(r, g, b).getHexString()) ?? null;
}

describe('WG2 tree art (models/trees.ts)', () => {
  it('every kind and stage is one cheap, indexed geometry standing on its foot', () => {
    for (const kind of TREE_ART_KINDS) {
      for (const stage of TREE_STAGES) {
        const g = treeGeometry(kind, stage);
        const id = `${kind}:${stage}`;
        expect(g.getIndex(), id).not.toBeNull();
        for (const a of ['position', 'normal', 'color', 'sway']) expect(g.getAttribute(a), `${id} ${a}`).toBeDefined();
        expect(g.userData.tris, id).toBeLessThanOrEqual(TREE_TRI_BUDGET);
        const box = g.boundingBox!;
        expect(box.min.y, id).toBeGreaterThanOrEqual(-0.001);
        expect(box.min.y, id).toBeLessThan(0.05); // it touches the host block
        const cx = (box.min.x + box.max.x) / 2;
        const cz = (box.min.z + box.max.z) / 2;
        expect(Math.abs(cx), id).toBeLessThan(0.4);
        expect(Math.abs(cz), id).toBeLessThan(0.4);
      }
    }
  });

  it('stages grow: sapling < young < full, the stump stays low, the giant is the biggest tree', () => {
    const h = (k: (typeof TREE_ART_KINDS)[number], s: (typeof TREE_STAGES)[number]): number => treeGeometry(k, s).userData.height as number;
    for (const k of TREE_ART_KINDS) {
      expect(h(k, 'sapling'), k).toBeLessThan(h(k, 'young'));
      expect(h(k, 'young'), k).toBeLessThan(h(k, 'full'));
      expect(h(k, 'stump'), k).toBeLessThan(0.7);
      expect(h(k, 'sapling'), k).toBeGreaterThan(0.6); // readable on a phone
    }
    for (const k of TREE_ART_KINDS) if (k !== 'giant') expect(h('giant', 'full')).toBeGreaterThan(h(k, 'full'));
  });

  it('colours: Endesga only, never outline or ink (no black surfaces)', () => {
    for (const kind of TREE_ART_KINDS) {
      for (const stage of TREE_STAGES) {
        const c = treeGeometry(kind, stage).getAttribute('color');
        const seen = new Set<string>();
        for (let i = 0; i < c.count; i++) {
          const name = paletteOf(c.getX(i), c.getY(i), c.getZ(i));
          expect(name, `${kind}:${stage} vertex ${i}`).not.toBeNull();
          seen.add(name!);
        }
        expect(seen.has('outline') || seen.has('ink'), `${kind}:${stage}`).toBe(false);
        if (stage === 'full') expect(seen.size, `${kind} full has 3+ tones`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('the crown sways, the foot never does', () => {
    for (const kind of TREE_ART_KINDS) {
      const g = treeGeometry(kind, 'full');
      const pos = g.getAttribute('position');
      const sway = g.getAttribute('sway');
      let top = 0;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) < 0.3) expect(sway.getX(i), kind).toBe(0);
        top = Math.max(top, sway.getX(i));
      }
      expect(top, kind).toBeCloseTo(1, 5);
    }
    const stump = treeGeometry('oak', 'stump').getAttribute('sway');
    for (let i = 0; i < stump.count; i++) expect(stump.getX(i)).toBe(0);
  });

  it('geometries are cached; fruit picks a variant only on the fruit kind', () => {
    expect(treeGeometry('oak', 'full')).toBe(treeGeometry('oak', 'full'));
    expect(treeGeometry('oak', 'full', 'apple')).toBe(treeGeometry('oak', 'full'));
    expect(treeGeometry('fruit', 'full', 'pear')).not.toBe(treeGeometry('fruit', 'full', 'apple'));
    expect(treeGeometry('fruit', 'full')).toBe(treeGeometry('fruit', 'full', 'apple'));
    expect(treeGeometry('fruit', 'full', 'none').userData.tris).toBeLessThan(treeGeometry('fruit', 'full').userData.tris);
  });

  it('maps the WG1 kind ids to art kinds', () => {
    expect(treeArtKind('oak')).toEqual({ kind: 'oak', fruit: 'none' });
    expect(treeArtKind('pine').kind).toBe('pine');
    expect(treeArtKind('birch').kind).toBe('birch');
    expect(treeArtKind('apple')).toEqual({ kind: 'fruit', fruit: 'apple' });
    expect(treeArtKind('plum')).toEqual({ kind: 'fruit', fruit: 'plum' });
    expect(treeArtKind('rowan')).toEqual({ kind: 'fruit', fruit: 'rowan' });
    expect(treeArtKind('giant').kind).toBe('giant');
    expect(treeArtKind('willow').kind).toBe('oak'); // until it has its own art
    expect(treeLeafColors('pine')).toHaveLength(3);
    expect(treeLook({ kind: 'rowan', stage: 'grown' })).toEqual({ kind: 'fruit', stage: 'full', fruit: 'rowan' });
    expect(treeLook({ kind: 'oak', stage: 'sprout' }).stage).toBe('sapling');
    expect(treeLook({ kind: 'birch', stage: 'stump' }).stage).toBe('stump');
    for (const id of ['oak', 'birch', 'pine', 'willow', 'rowan']) expect(treeGeometry(treeLook({ kind: id, stage: 'grown' }).kind, 'full')).toBeDefined();
  });

  it('variation is seeded by the cell, near white, and the matrix stands the tree on its spot', () => {
    const a = treeVariation(3, 9);
    const b = treeVariation(3, 9);
    expect(a.yaw).toBe(b.yaw);
    expect(a.tint.equals(b.tint)).toBe(true);
    for (let x = 0; x < 40; x++) {
      const v = treeVariation(x, x * 3 + 1);
      expect(v.scale).toBeGreaterThanOrEqual(0.9);
      expect(v.scale).toBeLessThanOrEqual(1.1);
      expect(v.lean).toBeLessThanOrEqual(0.05);
      for (const ch of [v.tint.r, v.tint.g, v.tint.b]) {
        expect(ch).toBeGreaterThan(0.9);
        expect(ch).toBeLessThanOrEqual(1.02);
      }
    }
    const m = treeMatrix(5.5, 3, 7.5, a);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    expect(p.toArray()).toEqual([5.5, 3, 7.5]);
    const fallen = new THREE.Vector3(0, 1, 0).applyMatrix4(treeMatrix(0, 0, 0, a, new THREE.Matrix4(), 1));
    expect(fallen.y).toBeLessThan(0.2); // fall = 1 lies (almost) flat
  });

  it('one shared material with vertex colours', () => {
    expect(treeMaterial()).toBe(treeMaterial());
    expect(treeMaterial().vertexColors).toBe(true);
  });
});
