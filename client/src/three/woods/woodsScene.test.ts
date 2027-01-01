import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { inPondCell, pathDist, riverEdge, squareFestivalAt, WOODS, WOODS_NODES, woodsBlocked, woodsBridge } from '@pixel-hotel/shared';
import { bankEdge, groundY, RIVER_Y, woodsScatter } from './woodsLand.ts';
import { hex } from '../kit.ts';
import { BIRD_SCARE, birdSpots, createWoodsBirds } from './woodsBirds.ts';
import { buildParkWorld, SNOW_TREES, woodsMaterial } from './woodsScene.ts';
import { seasonGreens, woodsDress } from './woodsSeason.ts';

const tris = (m: THREE.Mesh): number => {
  const g = m.geometry;
  const n = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  return m instanceof THREE.InstancedMesh ? n * m.count : n;
};

describe('the park and its wood', () => {
  it('is flat where you walk, wet where the river is', () => {
    for (let r = 0; r < WOODS.h; r++) for (let c = 0; c < WOODS.w; c++) {
      const [x, z] = [c + 0.5, r + 0.5];
      if (!woodsBlocked(c, r) && !inPondCell(c, r) && bankEdge(x, z) > 0.45) expect(groundY(x, z), `${c},${r}`).toBeCloseTo(0, 5);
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

  it('wears the season of the town: snow on Midwinter, green in July, one colour ramp in autumn', () => {
    expect(woodsDress(Date.UTC(2026, 11, 22))).toEqual({ snow: squareFestivalAt(Date.UTC(2026, 11, 22))?.snow ?? false, season: 'winter', festive: true });
    expect(woodsDress(Date.UTC(2027, 0, 6))).toEqual({ snow: true, season: 'winter', festive: false });
    expect(woodsDress(Date.UTC(2026, 11, 22)).snow).toBe(true);
    expect(woodsDress(Date.UTC(2026, 6, 15))).toEqual({ snow: false, season: 'summer', festive: false });
    const green = new THREE.Color(hex('green'));
    const at = (d: Parameters<typeof seasonGreens>[2]): THREE.Color => {
      const c = [green.r, green.g, green.b];
      seasonGreens(c, 0, d);
      return new THREE.Color(...(c as [number, number, number]));
    };
    expect(at({ snow: false, season: 'summer' }).getHex()).toBe(green.getHex());
    expect(at({ snow: true, season: 'winter' }).getHex()).toBe(green.getHex());
    expect(at({ snow: false, season: 'autumn' }).getHex()).toBe(new THREE.Color(hex('orange')).getHex());
  });

  it('every corner of the forest has its place in the leaf atlas and, under snow, how much it faces up', () => {
    const w = buildParkWorld({ snow: true, season: 'winter' });
    const trees = w.group.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && o.name === 'woods-trees');
    expect(trees.length).toBeGreaterThan(10);
    for (const m of trees) {
      const n = m.geometry.getAttribute('position').count;
      expect(m.geometry.getAttribute('uv').count).toBe(n);
      expect(m.geometry.getAttribute('aUp').count).toBe(n);
    }
  });

  it('has birds on open ground that fly off when you come close, and sleep at night', () => {
    const spots = birdSpots();
    expect(spots.length).toBeGreaterThan(20);
    for (const s of spots) expect(woodsBlocked(Math.floor(s.x), Math.floor(s.z)), `${s.x},${s.z}`).toBe(false);
    const b = createWoodsBirds();
    const bodies = b.group.children[0] as THREE.InstancedMesh;
    const at = (): THREE.Vector3 => {
      const m = new THREE.Matrix4();
      bodies.getMatrixAt(0, m);
      return new THREE.Vector3().setFromMatrixPosition(m);
    };
    b.update(0, 0.016, { x: -50, z: -50 }, 0, false);
    const was = at();
    const me = { x: was.x + 0.5, z: was.z };
    for (let i = 1; i < 150; i++) b.update(i * 0.016, 0.016, me, 0, false);
    expect(Math.hypot(at().x - me.x, at().z - me.z)).toBeGreaterThan(BIRD_SCARE);
    expect(at().y).toBeLessThan(0.2);
    b.update(3, 0.016, me, 1, false);
    expect(b.group.visible).toBe(false);
    b.dispose();
  });

  it.each([{ snow: false, season: 'summer' }, { snow: true, season: 'winter' }] as const)('stays in budget: what one phone view can hold, and the whole wood (%o)', (dress) => {
    const w = buildParkWorld(dress);
    w.animate(1); // the butterflies fly to their meadow (they are made at 0, 0)
    w.group.updateMatrixWorld(true);
    let all = 0;
    let calls = 0;
    let worst = 0;
    const meshes: THREE.Mesh[] = [];
    w.group.traverseVisible((o) => {
      if (o instanceof THREE.Mesh && o.visible) meshes.push(o);
    });
    for (const m of meshes) all += tris(m);
    // A phone at the arrival zoom: about 9 x 20 cells across the ground, seen at 45 degrees.
    const cam = new THREE.OrthographicCamera(-5, 5, 10, -10, 0.1, 200);
    for (const [x, z] of [[24, 43], [11, 39], [25, 21], [10, 22], [40, 22], [39, 42], [25, 30], [33, 8], [15, 9], [9, 6], [17, 15], [34, 50]] as const) for (const yaw of [0.785, 2.356, 3.927, 5.498]) {
      cam.position.set(x + Math.sin(yaw) * 52, 30, z + Math.cos(yaw) * 52);
      cam.lookAt(x, 0, z);
      cam.updateMatrixWorld(true);
      const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const seen = meshes.filter((m) => !m.frustumCulled || f.intersectsObject(m));
      worst = Math.max(worst, seen.reduce((n, m) => n + tris(m), 0));
      calls = Math.max(calls, seen.length);
    }
    console.info(`park: ${Math.round(all)} triangles, worst phone view ${Math.round(worst)} in ${calls} draw calls`);
    expect(all).toBeLessThan(260_000);
    expect(worst).toBeLessThan(150_000);
    expect(calls).toBeLessThan(75);
  });
});

describe('nothing in the wood is cut open for the view (25 Dec)', () => {
  it('no tree, stone or park piece throws pixels away round the doll', () => {
    for (const snow of [undefined, SNOW_TREES]) for (const trees of ['solid', 'depth', 'ghost'] as const) {
      const m = woodsMaterial({ uT: { value: 0 }, uMe: { value: new THREE.Vector3() }, uToCam: { value: new THREE.Vector3() } }, snow === undefined ? { trees } : { snow, trees });
      const sh = { uniforms: {} as Record<string, unknown>, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <clipping_planes_fragment>' };
      m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
      expect(sh.fragmentShader).not.toContain('discard');
      expect(sh.uniforms.uT).toBeDefined();
    }
  });
});
