// BIG-BEACH-2 (19 Dec): South Beach's own phone budget, counted offline (headless geometry). The coast walk east of the headland
// bakes into the existing shore / sea / foam meshes: no new mesh (= no new draw call), and a fixed triangle cap. Measured 19 Dec:
// before the coast walk 41.5k (summer) / 45.7k (snow) triangles in 27 meshes; after 49.5k / 53.8k, same 27 meshes. In the browser
// (412x915, shadow pass included) the beach frame went from about 81k to about 99k triangles at 34-55 calls (e2e/tools/beach-big-19dec.mjs).
// Slice 2 (19 Dec): the coast walk's rolling swash joins the cove's swash mesh (no new mesh): +0.9k triangles (no shadow pass);
// measured 51.0k / 55.3k, caps 51.5k / 55.8k. The live phone cap (110k incl. shadows) is checked in the browser (NOTES BIG-BEACH-2 SLICE 2).
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createBeachScene } from './beachScene3d.ts';
import { COAST_LIGHT } from './beachCoast3d.ts';
import { EAST_COAST, onBeach } from './beachMove.ts';

function count(scene: THREE.Scene) {
  let tris = 0, meshes = 0;
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (let p: THREE.Object3D | null = m; p; p = p.parent) if (!p.visible) return;
    meshes++;
    const g = m.geometry;
    tris += (g.index ? g.index.count : g.attributes.position!.count) / 3;
  });
  return { tris, meshes };
}

it.each([[false, 51_500], [true, 55_800]] as const)('snow %s: the beach stays in 27 meshes and under %i triangles', (snow, cap) => {
  const scene = new THREE.Scene();
  const world = createBeachScene(scene, snow);
  const { tris, meshes } = count(scene);
  expect(meshes).toBeLessThanOrEqual(27);
  expect(tris).toBeLessThanOrEqual(cap);
  world.dispose();
});

it('the lighthouse stands on its rocks past the end of the walk, never on the sand you walk', () => {
  const [x, z] = COAST_LIGHT;
  expect(onBeach([x, z])).toBe(false);
  expect(x - EAST_COAST.x1).toBeGreaterThanOrEqual(1.6);
});
