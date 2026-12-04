// TOWN WATER (owner 4 Dec: "there is no water, only 3 blue bars"): ONE animated mesh for all the open water of the town: the CANAL's
// surface (a quad per water cell, a hair under the quay's edge, over a dark bed) and the FOUNTAIN (the basin's disc, the upper bowl's
// disc and the four streams that fall from the bowl's lip). The look is the realm pond's (realm/pondWater3d.ts): the lakeside water
// colours, a calm crossing shimmer, glints, a soft foam line along every bank, all worked out in the shader from the world position,
// one small vertex attribute (bank, kind) and one time uniform: 1 draw call, no texture, no reflections. Under reduced motion the
// time stands still (the water is drawn, it does not move). In a snowy festival the water is ice: this mesh is not made and the baked
// pale plates stay (townCanal3d.ts canalBed, the fountain's discs). No rules here: the water cells block in the shared nav grid.
// SQ1 PLAZA DRESS (docs/PLAN-SQUARE-POLISH.md): the fountain is WIDE and TWO-TIER (fountain3d.ts): the wide basin inside its sit rim, the
// big bowl and the small top bowl, falls from both bowls, four arcing JETS from the basin's edge toward the middle, a SPARKLE ring where
// the falls land and a few COIN glints on the basin floor. Kinds per vertex (aWater.y): 0 a surface, 1 a falling stream or jet, 2 the
// sparkle ring, 3 a coin. Still one mesh, one draw call.
import * as THREE from 'three';
import { canalCells, SQUARE_H, SQUARE_W } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { canalHole, WATER_Y } from './townCanal3d.ts';

/** The fountain's water (local to its middle; world units = cells): the basin disc inside the rim, the upper bowl, the falls. */
export const FOUNTAIN_WATER = {
  basinY: 0.38, basinR: 2.2, bowlY: 1.585, bowlR: 1.2, topY: 2.305, topR: 0.6,
  fallR: 1.3, topFallR: 0.68, fallW: 0.2, falls: 4, jets: 4, jetFrom: 2.1, jetTo: 1.45, jetPeak: 0.62, coins: 9,
} as const;
/** The canal's surface lies this far above its bed plate. */
export const CANAL_SURFACE_LIFT = 0.1;

export interface TownWater3d {
  readonly mesh: THREE.Mesh;
  update(t: number): void;
  dispose(): void;
}

interface Buf {
  pos: number[];
  /** Per vertex: x = how near a bank (0 open water, 1 on the edge), y = the kind (0 a surface, 1 a falling stream or jet, 2 sparkle, 3 coin). */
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

/** SQ1: an arcing JET, a ribbon (w wide, flat to the ground) from radius r0 at the water up over `peak` and down at radius r1, along the
 * line from the middle (cx, cz) at `angle`; segs quads. Kind 1 (it shimmers like a falling stream). Pure. */
export function waterJet(buf: Buf, cx: number, cz: number, angle: number, r0: number, r1: number, y: number, peak: number, w: number, segs = 4): void {
  const b = buf.pos.length / 3;
  const sx = Math.sin(angle);
  const sz = Math.cos(angle);
  const tx = Math.cos(angle) * (w / 2);
  const tz = -Math.sin(angle) * (w / 2);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const r = r0 + (r1 - r0) * t;
    const h = y + 4 * peak * t * (1 - t);
    // The ribbon thins toward its end (the water spreads into drops).
    const k = 1 - t * 0.45;
    buf.pos.push(cx + sx * r - tx * k, h, cz + sz * r - tz * k, cx + sx * r + tx * k, h, cz + sz * r + tz * k);
    buf.water.push(0, 1, 0, 1);
  }
  for (let i = 0; i < segs; i++) {
    const a = b + i * 2;
    buf.idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
}

/** SQ1: a flat RING of water surface (r0 to r1) a hair over the basin: the sparkle where the falls land. Kind 2. Pure. */
export function sparkleRing(buf: Buf, x: number, y: number, z: number, r0: number, r1: number, sides = 12): void {
  const b = buf.pos.length / 3;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    buf.pos.push(x + Math.sin(a) * r0, y, z + Math.cos(a) * r0, x + Math.sin(a) * r1, y, z + Math.cos(a) * r1);
    buf.water.push(0, 2, 0, 2);
  }
  for (let i = 0; i < sides; i++) {
    const a = b + i * 2;
    const n = b + ((i + 1) % sides) * 2;
    buf.idx.push(a, a + 1, n + 1, a, n + 1, n);
  }
}

/** SQ1: the COIN glints on the basin floor: n small square quads at fixed spots (a golden-angle spiral between the big bowl's shadow and
 * the rim), kind 3. Pure. */
export function coinGlints(buf: Buf, x: number, y: number, z: number, r0: number, r1: number, n: number, size = 0.09): void {
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + 0.4;
    const r = r0 + ((i * 0.618034) % 1) * (r1 - r0);
    const cx = x + Math.sin(a) * r;
    const cz = z + Math.cos(a) * r;
    const b = buf.pos.length / 3;
    const h = size / 2;
    buf.pos.push(cx - h, y, cz - h, cx + h, y, cz - h, cx + h, y, cz + h, cx - h, y, cz + h);
    for (let k = 0; k < 4; k++) buf.water.push(0, 3);
    buf.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
}

/** All the town's water as one buffer: the canal and, when the fountain's middle is given, its basin, two bowls, falls, jets, sparkle and
 * coins (SQ1). Pure. */
export function townWaterBuffer(fountain: { x: number; z: number } | null): Buf {
  const buf = canalSurface(WATER_Y + CANAL_SURFACE_LIFT);
  if (fountain) {
    const F = FOUNTAIN_WATER;
    const { x, z } = fountain;
    waterDisc(buf, x, F.basinY, z, F.basinR, 12);
    waterDisc(buf, x, F.bowlY, z, F.bowlR, 10);
    waterDisc(buf, x, F.topY, z, F.topR, 8);
    // The big bowl spills into the basin, the top bowl into the big bowl (turned half a step: the falls never stand in one line).
    for (let k = 0; k < F.falls; k++) waterFall(buf, x, z, Math.PI / 4 + (k * Math.PI * 2) / F.falls, F.fallR, F.fallW, F.basinY, F.bowlY - 0.04);
    for (let k = 0; k < F.falls; k++) waterFall(buf, x, z, (k * Math.PI * 2) / F.falls, F.topFallR, F.fallW * 0.7, F.bowlY, F.topY - 0.03);
    // The jets rise between the rim's seats (the seats sit on the four sides), a little off the falls so they never overlap.
    for (let k = 0; k < F.jets; k++) waterJet(buf, x, z, Math.PI / 4 + (k * Math.PI * 2) / F.jets + 0.3, F.jetFrom, F.jetTo, F.basinY, F.jetPeak, 0.09);
    sparkleRing(buf, x, F.basinY + 0.004, z, F.fallR - 0.22, F.fallR + 0.32, 12);
    coinGlints(buf, x, F.basinY + 0.002, z, 0.95, 2.0, F.coins);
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
  if (vWater.y > 2.5) {
    // SQ1 a coin on the basin floor: gold that catches the light now and then.
    float tw = sin(uTime * 2.1 + vWaterPos.x * 13.1 + vWaterPos.z * 7.7);
    diffuseColor.rgb = mix(vec3(0.72, 0.5, 0.2), vec3(1.0, 0.93, 0.55), smoothstep(0.1, 1.0, tw));
    diffuseColor.a = 0.8;
  } else if (vWater.y > 1.5) {
    // SQ1 the sparkle ring where the falls land: white foam flecks that twinkle in and out.
    float s = sin(vWaterPos.x * 9.7 + uTime * 3.1) * sin(vWaterPos.z * 8.3 - uTime * 2.6);
    float s2 = sin((vWaterPos.x + vWaterPos.z) * 6.3 - uTime * 4.2);
    float f = max(smoothstep(0.45, 0.95, s), smoothstep(0.82, 1.0, s2));
    diffuseColor.rgb = mix(vec3(0.7, 0.92, 1.0), vec3(1.0), f);
    diffuseColor.a = 0.18 + 0.72 * f;
  } else if (vWater.y > 0.5) {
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
