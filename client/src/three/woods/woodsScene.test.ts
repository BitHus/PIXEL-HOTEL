import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { pathDist, riverEdge, WOODS, WOODS_NODES, woodsBlocked, woodsBridge, woodsRoom } from '@pixel-hotel/shared';
import { bankEdge, groundY, RIVER_Y, woodsScatter } from './woodsLand.ts';
import { buildWoodsWorld } from './woodsScene.ts';

const tris = (m: THREE.Mesh): number => {
  const g = m.geometry;
  const n = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  return m instanceof THREE.InstancedMesh ? n * m.count : n;
};

describe('the woodland picture', () => {
  it('is flat where you walk, wet where the river is', () => {
    for (let r = 0; r < WOODS.h; r++) for (let c = 0; c < WOODS.w; c++) {
      const [x, z] = [c + 0.5, r + 0.5];
      if (!woodsBlocked(c, r) && bankEdge(x, z) > 0.45) expect(groundY(x, z), `${c},${r}`).toBeCloseTo(0, 5);
      if (riverEdge(x, z) < -1) expect(groundY(x, z)).toBeLessThan(RIVER_Y);
    }
  });

  it('grows trees, boulders and bushes only where nobody walks, never on a path, the bridge or a thing you use', () => {
    const s = woodsScatter();
    const b = woodsBridge();
    for (const g of [...s.growth, ...s.boulders.filter((k) => k.k > 0.35)]) {
      if (g.x < 0 || g.z < 0 || g.x >= WOODS.w || g.z >= WOODS.h) continue;
      expect(woodsBlocked(Math.floor(g.x), Math.floor(g.z)), `${g.x},${g.z}`).toBe(true);
      expect(pathDist(g.x, g.z)).toBeGreaterThan(1);
      expect(g.x > b.c && g.x < b.c + b.w && g.z > b.r && g.z < b.r + b.h).toBe(false);
      expect(WOODS_NODES.every((n) => Math.hypot(n.x / 32 - g.x, n.y / 32 - g.z) > 0.9)).toBe(true);
    }
    expect(new Set(s.growth.map((g) => g.kind)).size).toBeGreaterThanOrEqual(5);
  });

  it('stays in budget: what one phone view can hold, and the whole wood', () => {
    const w = buildWoodsWorld(woodsRoom());
    w.group.updateMatrixWorld(true);
    let all = 0;
    let calls = 0;
    let worst = 0;
    const meshes: THREE.Mesh[] = [];
    w.group.traverse((o) => {
      if (o instanceof THREE.Mesh && o.visible) meshes.push(o);
    });
    for (const m of meshes) all += tris(m);
    // A phone at the arrival zoom: about 9 x 20 cells across the ground, seen at 45 degrees.
    const cam = new THREE.OrthographicCamera(-5, 5, 10, -10, 0.1, 200);
    for (const [x, z] of [[24, 31], [11, 27], [25, 9], [10, 10], [40, 10], [39, 30], [25, 18]] as const) for (const yaw of [0.785, 2.356, 3.927, 5.498]) {
      cam.position.set(x + Math.sin(yaw) * 52, 30, z + Math.cos(yaw) * 52);
      cam.lookAt(x, 0, z);
      cam.updateMatrixWorld(true);
      const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const seen = meshes.filter((m) => !m.frustumCulled || f.intersectsObject(m));
      worst = Math.max(worst, seen.reduce((n, m) => n + tris(m), 0));
      calls = Math.max(calls, seen.length);
    }
    console.info(`woodland: ${Math.round(all)} triangles, worst phone view ${Math.round(worst)} in ${calls} draw calls`);
    expect(all).toBeLessThan(260_000);
    expect(worst).toBeLessThan(150_000);
    expect(calls).toBeLessThan(75);
  });
});
