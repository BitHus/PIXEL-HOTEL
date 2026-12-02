// W6 POND WATER (the look; the rules are shared/src/realm/pond.ts): ONE mesh for the whole pond (a quad per water cell at the surface,
// REALM_POND_WATER_TOP up in the water cell), the lakeside's water colours (outdoors/lakeScene.ts), a calm moving shimmer and a soft
// foam line along the banks, both worked out in the shader from the world position and one time uniform: 1 draw call, no texture.
// realmChunks.ts owns it (adds it to its group, animates it in update, frees it in dispose). The chunk mesher leaves water cells out
// and draws the bed and the banks round them like faces to air.
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, type PaletteName, pondOf, pondWaterCells, REALM_POND_WATER_TOP, type RealmGrid } from '@pixel-hotel/shared';

const hex = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;

/** How wide the foam line along a bank is (blocks) and how much it breathes. */
export const POND_FOAM = { width: 0.2, wobble: 0.05 } as const;

export interface PondWater3d {
  /** The water mesh (null when the pond holds no water cell). */
  readonly mesh: THREE.Mesh | null;
  /** The surface height (world units = blocks). */
  readonly y: number;
  update(t: number): void;
  dispose(): void;
}

/** The pond's surface quads: positions (x, y, z per corner) and indices, one quad per water column. Pure (tested). */
export function pondQuads(cells: readonly { x: number; z: number }[], y: number): { pos: number[]; idx: number[] } {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const c of cells) {
    const b = pos.length / 3;
    pos.push(c.x, y, c.z, c.x, y, c.z + 1, c.x + 1, y, c.z + 1, c.x + 1, y, c.z);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { pos, idx };
}

export function createPondWater(g: RealmGrid): PondWater3d {
  const pond = pondOf(g);
  const cells = pondWaterCells(g, pond);
  const y = pond.level + REALM_POND_WATER_TOP;
  if (cells.length === 0) return { mesh: null, y, update() {}, dispose() {} };
  const q = pondQuads(cells, y);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(q.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(q.idx);
  geo.computeBoundingSphere();
  const uTime = { value: 0 };
  const uRect = { value: new THREE.Vector4(pond.x0, pond.z0, pond.x0 + pond.w, pond.z0 + pond.d) };
  const mat = new THREE.MeshStandardMaterial({
    color: hex('sky'),
    transparent: true,
    opacity: 0.84,
    roughness: 0.35,
    metalness: 0,
    emissive: new THREE.Color(hex('navy')),
    emissiveIntensity: 0.18,
    depthWrite: false,
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime, uRect });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPondPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPondPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPondPos;\nuniform float uTime;\nuniform vec4 uRect;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  {
    // A calm shimmer: two slow crossing waves lighten and darken the water a little.
    float w = sin(vPondPos.x * 2.7 + uTime * 0.9) * sin(vPondPos.z * 2.3 - uTime * 0.7);
    diffuseColor.rgb *= 1.0 + w * 0.07;
    // Foam along the banks: distance to the pond's edge, a line that breathes.
    float d = min(min(vPondPos.x - uRect.x, uRect.z - vPondPos.x), min(vPondPos.z - uRect.y, uRect.w - vPondPos.z));
    float edge = ${POND_FOAM.width.toFixed(3)} + ${POND_FOAM.wobble.toFixed(3)} * sin(uTime * 1.6 + (vPondPos.x + vPondPos.z) * 3.1);
    float foam = 1.0 - smoothstep(0.02, edge, d);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), foam * 0.75);
    diffuseColor.a = mix(diffuseColor.a, 0.95, foam);
  }`,
      );
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'pondWater';
  mesh.renderOrder = 1;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.matrixAutoUpdate = false;
  return {
    mesh,
    y,
    update(t) {
      uTime.value = t;
      mat.opacity = 0.84 + Math.sin(t * 0.8) * 0.03;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
