// CS-1 TOWN WALL (townWall3d.ts): the wall is LOOK ONLY. Guards: nothing of it reaches into the town's walkable rectangle (below head
// height not at all; the wall walk's lip and tower caps above it by at most the old coping's 0.1), the textured bodies stay a small mesh
// (they are drawn in every camera window).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildNorthWall, buildTownWall, LOW, type WallPlan } from './townWall3d.ts';
import { CastleKit, castleMaterial, STUMP_H, STUMP_Z, TILE } from './castleKit3d.ts';

const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

const W = 48;
const H = 36;
const plan = (snow: boolean): WallPlan => ({
  w: W, h: H, northH: 3, northGaps: [[20, 28]], sideExits: [{ dir: 'left', row: 22 }, { dir: 'right', row: 15 }], archL: 23, archR: 25, canalOut: [6, 8], waterGate: [10, 0.88], wallTowers: [5.5, 39.5], snow,
});

/** How far a box reaches into the town rectangle (0 = it stays outside). */
function intrusion(b: THREE.Box3): number {
  const into = Math.min(b.max.x - 0, W - b.min.x, b.max.z - 0, H - b.min.z);
  return Math.max(0, into);
}

describe('town wall', () => {
  for (const snow of [false, true]) {
    it(`stays outside the walkable town ${snow ? '(midwinter)' : ''}`, () => {
      const t = new THREE.Group();
      const mesh = buildTownWall(t, plan(snow));
      t.add(mesh);
      t.updateMatrixWorld(true);
      const pos = mesh.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
        const into = Math.min(x, W - x, z, H - z);
        expect(into, `wall vertex ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`).toBeLessThanOrEqual(y < 1.5 ? 0.001 : 0.1);
      }
      const b = new THREE.Box3();
      for (const o of t.children) {
        if (o === mesh) continue;
        b.setFromObject(o);
        expect(intrusion(b), `piece at ${b.min.x.toFixed(2)},${b.min.y.toFixed(2)},${b.min.z.toFixed(2)}`).toBeLessThanOrEqual(b.min.y < 1.5 ? 0.001 : 0.1);
      }
      // The textured bodies: one small mesh (every camera window draws all of it).
      const tris = (mesh.geometry.getAttribute('position').count) / 3;
      expect(tris).toBeLessThan(700);
    });
  }

  it('the castle side stays behind the town\'s edge, only the water gate\'s arch and the crowns over every head reach out', () => {
    const t = new THREE.Group();
    const k = new CastleKit();
    buildNorthWall(t, { west: k, east: k, outer: k }, plan(false));
    const pos = k.geometry().getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      if (x < 0 || x > W || y >= 1.7) continue; // a cloth's hem hangs at 1.9 and up, over every head
      const atWater = Math.abs(x - 10) < 1.35; // the arch stands over the canal: nobody walks there
      expect(z, `${x.toFixed(2)},${y.toFixed(2)}`).toBeLessThanOrEqual(atWater ? 0.35 : 0.75 * Number(x < 0.9 || x > W - 0.9)); // the end towers' round foot in the corners, as before
    }
    expect(k.triangles).toBeLessThan(3_600);
  });

  it('a stone course runs on from the wall into the towers: every upright ashlar face counts its rows from the ground', () => {
    const k = new CastleKit();
    buildNorthWall(new THREE.Group(), { west: k, east: k, outer: k }, plan(false));
    const g = k.geometry();
    const [pos, nor, surf] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('surf')];
    let n = 0;
    for (let i = 0; i < pos.count; i++) {
      if (surf.getZ(i) !== 1 || Math.abs(nor.getY(i)) > 0.05) continue;
      const off = (((surf.getY(i) - pos.getY(i)) % TILE) + TILE) % TILE;
      expect(Math.min(off, TILE - off)).toBeLessThan(0.05);
      n++;
    }
    expect(n).toBeGreaterThan(500);
  });

  it('is low on the three village sides: you look over it', () => {
    const t = new THREE.Group();
    const mesh = buildTownWall(t, plan(false));
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) if (pos.getZ(i) > 1) expect(pos.getY(i)).toBeLessThan(1.6);
    expect(LOW.h + LOW.walkH).toBeLessThan(1);
  });

  it('sunk castle side: the stump comes first in the mesh and nothing below the cut is left out of it', () => {
    const k = new CastleKit();
    buildNorthWall(new THREE.Group(), { west: k, east: k, outer: k }, plan(false));
    const g = k.geometry();
    const pos = g.getAttribute('position');
    const stump = g.userData.stump as number;
    expect(stump).toBeGreaterThan(300);
    expect(stump).toBeLessThan(pos.count / 2);
    for (let i = stump; i < pos.count; i++) expect(pos.getY(i) >= STUMP_H || pos.getZ(i) <= STUMP_Z + 1e-6 || i % 3 !== 0 || [0, 1, 2].every((j) => pos.getY(i + j) >= STUMP_H)).toBe(true);
  });

  it('the castle shader has no unfilled template text (one slip and the whole castle is gone)', () => {
    const s = { uniforms: {}, vertexShader: '#include <common>#include <begin_vertex>', fragmentShader: '#include <common>#include <color_fragment>#include <normal_fragment_maps>' };
    castleMaterial(true).onBeforeCompile(s as never, null as never);
    expect(s.fragmentShader).toContain(`vAt.z < ${STUMP_Z.toFixed(2)}`);
    expect(s.fragmentShader + s.vertexShader).not.toContain('${');
  });
});
