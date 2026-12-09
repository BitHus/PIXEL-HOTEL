// TOWN WATER (owner 4 Dec: "there is no water, only 3 blue bars"): ONE animated mesh for all the open water of the town: the CANAL's
// surface (a quad per water cell, a hair under the quay's edge, over a dark bed) and the FOUNTAIN (the basin's disc, the upper bowl's
// disc and the four streams that fall from the bowl's lip). WT1: the look is the game's ONE water material (fx/waterLook3d.ts: depth
// tint, shimmer, caustics, glints, a soft foam line along every bank, night), worked out in the shader from the world position and one
// small vertex attribute (distance to the bank, kind): 1 draw call, no texture, no reflections. Under reduced motion the
// time stands still (the water is drawn, it does not move). In a snowy festival the water is ice: this mesh is not made and the baked
// pale plates stay (townCanal3d.ts canalBed, the fountain's discs). No rules here: the water cells block in the shared nav grid.
// SQ1 PLAZA DRESS (docs/PLAN-SQUARE-POLISH.md): the fountain is WIDE and TWO-TIER (fountain3d.ts): the wide basin inside its sit rim, the
// big bowl and the small top bowl, falls from both bowls, four arcing JETS from the basin's edge toward the middle, a SPARKLE ring where
// the falls land and a few COIN glints on the basin floor. Kinds per vertex (aWater.y): 0 a surface, 1 a falling stream or jet, 2 the
// sparkle ring, 3 a coin. Still one mesh, one draw call.
import * as THREE from 'three';
import { canalCells, SQUARE_H, SQUARE_W } from '@pixel-hotel/shared';
import { createWaterLook, tagWater } from '../fx/waterLook3d.ts';
import { canalHole, WATER_Y } from './townCanal3d.ts';

/** The fountain's water (local to its middle; world units = cells): the basin disc inside the rim, the upper bowl, the falls. */
export const FOUNTAIN_WATER = {
  basinY: 0.38, basinR: 2.2, bowlY: 1.585, bowlR: 1.2, topY: 2.305, topR: 0.6,
  fallR: 1.3, topFallR: 0.68, fallW: 0.2, falls: 4, jets: 4, jetFrom: 2.1, jetTo: 1.45, jetPeak: 0.62, coins: 9,
} as const;
/** WT2: the town's foam line (blocks): thin, only at the banks (the shared 'clear' tone's 0.3 covered a third of the 2-wide canal). */
export const TOWN_FOAM = 0.12;
/** The canal's surface lies this far above its bed plate. */
export const CANAL_SURFACE_LIFT = 0.1;

export interface TownWater3d {
  readonly mesh: THREE.Mesh;
  update(t: number): void;
  /** WT1: reduced motion (the clock stands still). */
  setCalm(calm: boolean): void;
  /** WT1: night 0..1. */
  night(n: number | boolean): void;
  dispose(): void;
}

interface Buf {
  pos: number[];
  /** Per vertex: x = blocks to the nearest bank (WT1: 0 on the edge; a canal corner 0 or 1, a disc's middle its radius), y = the kind (0 a surface, 1 a falling stream or jet, 2 sparkle, 3 coin). */
  water: number[];
  idx: number[];
}

/** WT2: each canal cell is split into CANAL_SUB x CANAL_SUB quads so the bank distance is smooth (owner 9 Dec: "the river was strangely
 * divided": one quad per cell with a 0 / 1 corner drew a triangle of foam at every step of the bend). */
export const CANAL_SUB = 2;
/** WT2: the bank distance is measured up to this many blocks (the canal is 2 wide: its middle is 1). */
const SHORE_CAP = 3;

/** WT2: the true distance (blocks) from a point to the nearest dry cell next to the canal, capped. The town's edge (the water gate, the
 * south arch) is no bank: the water runs on under the wall. Pure. */
export function canalShore(x: number, z: number, wet: (c: number, r: number) => boolean): number {
  let best = SHORE_CAP;
  const c0 = Math.floor(x);
  const r0 = Math.floor(z);
  for (let rr = r0 - SHORE_CAP; rr <= r0 + SHORE_CAP; rr++) {
    for (let cc = c0 - SHORE_CAP; cc <= c0 + SHORE_CAP; cc++) {
      if (rr < 0 || rr >= SQUARE_H || cc < 0 || cc >= SQUARE_W || wet(cc, rr)) continue;
      const dx = Math.max(cc - x, 0, x - (cc + 1));
      const dz = Math.max(rr - z, 0, z - (rr + 1));
      best = Math.min(best, Math.hypot(dx, dz));
    }
  }
  return best;
}

/** The canal's surface: CANAL_SUB^2 quads per open water cell, each vertex carrying its true distance to the bank (canalShore). Pure. */
export function canalSurface(y: number, buf: Buf = { pos: [], water: [], idx: [] }): Buf {
  const cells = canalCells();
  const wet = (c: number, r: number): boolean => cells.has(`${c},${r}`);
  const n = CANAL_SUB;
  for (const k of cells) {
    const [c, r] = k.split(',').map(Number) as [number, number];
    if (!canalHole(c, r)) continue;
    const b = buf.pos.length / 3;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = c + i / n;
        const z = r + j / n;
        buf.pos.push(x, y, z);
        buf.water.push(canalShore(x, z, wet), 0);
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = b + j * (n + 1) + i;
        buf.idx.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1);
      }
    }
  }
  return buf;
}

/** A round water surface (a fan: the middle is open water, the rim is bank). Pure. */
export function waterDisc(buf: Buf, x: number, y: number, z: number, r: number, sides = 10): void {
  const b = buf.pos.length / 3;
  buf.pos.push(x, y, z);
  buf.water.push(r, 0);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    buf.pos.push(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
    buf.water.push(0, 0);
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
  // WT1: the ONE shared water look (fx/waterLook3d.ts); aWater.x is the distance to the bank, aWater.y the kind (falls, ring, coins).
  const look = createWaterLook(
    {
      key: 'town',
      vDecl: 'attribute vec2 aWater;\nvarying vec2 vWater;',
      vBody: 'vWater = aWater;',
      fDecl: 'varying vec2 vWater;',
      // WT2: ONE calm water: the canal, the basin and both bowls reach the same main colour a short way from their bank (a soft fade, never
      // a deep-blue middle in one bowl and teal in the next).
      fBody: 'wKind = vWater.y;\n    wShore = vWater.x;\n    wDeep = smoothstep(0.0, 1.0, vWater.x) * 0.6;',
    },
    { tone: 'clear', side: THREE.DoubleSide, foam: TOWN_FOAM },
  );
  const material = look.material;
  const mesh = tagWater(new THREE.Mesh(geo, material));
  mesh.name = 'town-water';
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return {
    mesh,
    update(t) {
      look.update(t);
    },
    setCalm(calm) {
      look.setCalm(calm);
    },
    night(n) {
      look.setNight(n);
    },
    dispose() {
      geo.dispose();
      look.dispose();
    },
  };
}
