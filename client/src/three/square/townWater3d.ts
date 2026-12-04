// TOWN WATER (owner 4 Dec: "there is no water, only 3 blue bars"): ONE animated mesh for all the open water of the town: the CANAL's
// surface (a quad per water cell, a hair under the quay's edge, over a dark bed) and the FOUNTAIN (the basin's disc, the upper bowl's
// disc and the four streams that fall from the bowl's lip). The look is the realm pond's (realm/pondWater3d.ts): the lakeside water
// colours, a calm crossing shimmer, glints, a soft foam line along every bank, all worked out in the shader from the world position,
// one small vertex attribute (bank, kind) and one time uniform: 1 draw call, no texture, no reflections. Under reduced motion the
// time stands still (the water is drawn, it does not move). In a snowy festival the water is ice: this mesh is not made and the baked
// pale plates stay (townCanal3d.ts canalBed, the fountain's discs). No rules here: the water cells block in the shared nav grid.
import * as THREE from 'three';
import { canalCells, SQUARE_H, SQUARE_W } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { canalHole, WATER_Y } from './townCanal3d.ts';

/** The fountain's water (local to its middle; world units = cells): the basin disc inside the rim, the upper bowl, the falls. */
export const FOUNTAIN_WATER = { basinY: 0.725, basinR: 1.36, bowlY: 1.69, bowlR: 0.78, fallR: 0.9, fallW: 0.2, falls: 4 } as const;
/** The canal's surface lies this far above its bed plate. */
export const CANAL_SURFACE_LIFT = 0.1;

export interface TownWater3d {
  readonly mesh: THREE.Mesh;
  update(t: number): void;
  dispose(): void;
}

interface Buf {
  pos: number[];
  /** Per vertex: x = how near a bank (0 open water, 1 on the edge), y = the kind (0 a surface, 1 a falling stream). */
  water: number[];
  idx: number[];
}

/** The canal's surface: one quad per open water cell; a corner is 'bank' when any of the four cells round it is not water. Pure. */
export function canalSurface(y: number, buf: Buf = { pos: [], water: [], idx: [] }): Buf {
  const wet = (c: number, r: number): boolean => canalCells().has(`${c},${r}`);
  // The town's edge (the water gate, the south arch) is no bank: the water runs on under the wall.
  const bank = (c: number, r: number): number => {
    for (const [dc, dr] of [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const) {
      const cc = c + dc;
      const rr = r + dr;
      if (rr < 0 || rr >= SQUARE_H || cc < 0 || cc >= SQUARE_W) continue;
      if (!wet(cc, rr)) return 1;
    }
    return 0;
  };
  for (const k of canalCells()) {
    const [c, r] = k.split(',').map(Number) as [number, number];
    if (!canalHole(c, r)) continue;
    const b = buf.pos.length / 3;
    for (const [dc, dr] of [[0, 0], [0, 1], [1, 1], [1, 0]] as const) {
      buf.pos.push(c + dc, y, r + dr);
      buf.water.push(bank(c + dc, r + dr), 0);
    }
    buf.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return buf;
}

/** A round water surface (a fan: the middle is open water, the rim is bank). Pure. */
export function waterDisc(buf: Buf, x: number, y: number, z: number, r: number, sides = 10): void {
  const b = buf.pos.length / 3;
  buf.pos.push(x, y, z);
  buf.water.push(0, 0);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    buf.pos.push(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
    buf.water.push(1, 0);
  }
  for (let i = 0; i < sides; i++) buf.idx.push(b, b + 1 + i, b + 1 + ((i + 1) % sides));
}

/** A falling stream: an upright quad of width w from y1 down to y0, facing outward from (cx, cz). Pure. */
export function waterFall(buf: Buf, cx: number, cz: number, angle: number, radius: number, w: number, y0: number, y1: number): void {
  const b = buf.pos.length / 3;
  const x = cx + Math.sin(angle) * radius;
  const z = cz + Math.cos(angle) * radius;
  const tx = Math.cos(angle) * (w / 2);
  const tz = -Math.sin(angle) * (w / 2);
  buf.pos.push(x - tx, y0, z - tz, x + tx, y0, z + tz, x + tx, y1, z + tz, x - tx, y1, z - tz);
  for (let i = 0; i < 4; i++) buf.water.push(0, 1);
  buf.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}

/** All the town's water as one buffer: the canal and, when the fountain's middle is given, its basin, bowl and falls. Pure. */
export function townWaterBuffer(fountain: { x: number; z: number } | null): Buf {
  const buf = canalSurface(WATER_Y + CANAL_SURFACE_LIFT);
  if (fountain) {
    const F = FOUNTAIN_WATER;
    waterDisc(buf, fountain.x, F.basinY, fountain.z, F.basinR, 12);
    waterDisc(buf, fountain.x, F.bowlY, fountain.z, F.bowlR, 8);
    for (let k = 0; k < F.falls; k++) waterFall(buf, fountain.x, fountain.z, Math.PI / 4 + (k * Math.PI * 2) / F.falls, F.fallR, F.fallW, F.basinY, F.bowlY - 0.04);
  }
  return buf;
}

/** The town's water mesh (null when there is no water at all). */
export function createTownWater(fountain: { x: number; z: number } | null): TownWater3d | null {
  const buf = townWaterBuffer(fountain);
  if (buf.idx.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('aWater', new THREE.Float32BufferAttribute(buf.water, 2));
  geo.setIndex(buf.idx);
  geo.computeBoundingSphere();
  const uTime = { value: 0 };
  const material = new THREE.MeshStandardMaterial({
    color: hex('sky'),
    transparent: true,
    opacity: 0.88,
    roughness: 0.35,
    metalness: 0,
    emissive: new THREE.Color(hex('navy')),
    emissiveIntensity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aWater;\nvarying vec3 vWaterPos;\nvarying vec2 vWater;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWater = aWater;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;\nvarying vec2 vWater;\nuniform float uTime;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  if (vWater.y > 0.5) {
    // A falling stream: pale streaks running down, brighter where the water is thick.
    float run = sin(vWaterPos.y * 13.0 + uTime * 8.0 + (vWaterPos.x + vWaterPos.z) * 17.0);
    diffuseColor.rgb = mix(vec3(0.55, 0.9, 0.98), vec3(1.0), smoothstep(-0.2, 0.9, run) * 0.8);
    diffuseColor.a = 0.9;
  } else {
    // A calm shimmer: two slow crossing waves lighten and darken the water a little.
    float w = sin(vWaterPos.x * 2.7 + uTime * 0.9) * sin(vWaterPos.z * 2.3 - uTime * 0.7);
    diffuseColor.rgb *= 1.0 + w * 0.09;
    // Glints: small bright flecks that drift with the current.
    float g = sin(vWaterPos.x * 6.1 + vWaterPos.z * 3.7 + uTime * 1.3) * sin(vWaterPos.z * 5.3 - vWaterPos.x * 2.9 - uTime * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.97, 1.0), smoothstep(0.86, 0.98, g) * 0.6);
    // Foam along the banks and rims: a line that breathes.
    float edge = 0.84 + 0.05 * sin(uTime * 1.6 + (vWaterPos.x + vWaterPos.z) * 3.1);
    float foam = smoothstep(edge, 1.0, vWater.x);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), foam * 0.6);
    diffuseColor.a = mix(diffuseColor.a, 0.95, foam);
  }`,
      );
  };
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'town-water';
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return {
    mesh,
    update(t) {
      uTime.value = t;
    },
    dispose() {
      geo.dispose();
      material.dispose();
    },
  };
}
