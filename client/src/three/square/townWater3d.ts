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
// SQ 13 DEC: the falls are full soft CURTAINS (an open ring of water from each bowl's lip to the pool under it) and both bowls are open
// (fountain3d.ts); the old four flat strips per bowl are gone.
import * as THREE from 'three';
import { canalCells, SQUARE_H, SQUARE_W } from '@pixel-hotel/shared';
import { createWaterLook, tagWater } from '../fx/waterLook3d.ts';
import { canalHole, WATER_Y } from './townCanal3d.ts';

/** The fountain's water (local to its middle; world units = cells): the basin disc inside the rim, the upper bowl, the falls. */
/** SQ 13 DEC (owner: "the water at the top", "the water in the middle"): the bowls are open with a stone lip (`lip`, `topLip` wide) and
 * the falls are full water CURTAINS from just outside each lip, flaring out a little as they drop (`flare`); `segs` round, `rows` down. */
export const FOUNTAIN_WATER = {
  basinY: 0.38, basinR: 2.2, bowlY: 1.585, bowlR: 1.2, topY: 2.305, topR: 0.8,
  lip: 0.14, topLip: 0.1, drumR: 0.46, drumH: 0.16,
  curtainGap: 0.025, flare: 0.26, topFlare: 0.1, segs: 12, topSegs: 10, rows: 3,
  jets: 4, jetFrom: 2.12, jetTo: 1.84, jetPeak: 0.42, coins: 9,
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

/** SQ 13 DEC: a falling water CURTAIN, a full open ring round (cx, cz): it leaves a bowl's lip at radius r1, height y1, and falls to y0,
 * bending out like thrown water (the radius grows by `flare` x the square root of the drop; rows bunch up near the lip where it bends).
 * Kind 1 (the falling-stream look); aWater.x = 1 + the drop share (0 at the lip, 1 at the foot), so the town material softens the curtain
 * toward its foot and gives it streaks (createTownWater). segs x rows quads. Pure. */
export function waterCurtain(buf: Buf, cx: number, cz: number, r1: number, flare: number, y0: number, y1: number, segs: number, rows: number): void {
  const b = buf.pos.length / 3;
  for (let j = 0; j <= rows; j++) {
    const u = (j / rows) ** 2;
    const r = r1 + flare * Math.sqrt(u);
    const y = y1 + (y0 - y1) * u;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      buf.pos.push(cx + Math.sin(a) * r, y, cz + Math.cos(a) * r);
      buf.water.push(1 + u, 1);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < segs; i++) {
      const a = b + j * segs + i;
      const n = b + j * segs + ((i + 1) % segs);
      buf.idx.push(a, a + segs, n + segs, a, n + segs, n);
    }
  }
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
    waterDisc(buf, x, F.bowlY, z, F.bowlR, 12);
    // The top bowl's water (its middle is under the statue's drum).
    waterDisc(buf, x, F.topY, z, F.topR, 10);
    // SQ 13 DEC: the big bowl spills into the basin and the top bowl into the big bowl as full soft curtains, each from just outside its
    // stone lip (was four thin flat strips that read as one broken cyan bar).
    const lipB = F.bowlR + F.lip + F.curtainGap;
    const lipT = F.topR + F.topLip + F.curtainGap;
    waterCurtain(buf, x, z, lipB, F.flare, F.basinY, F.bowlY + 0.02, F.segs, F.rows);
    waterCurtain(buf, x, z, lipT, F.topFlare, F.bowlY, F.topY + 0.02, F.topSegs, F.rows - 1);
    // The jets rise between the rim's seats (the seats sit on the four sides) and land just outside the big curtain.
    for (let k = 0; k < F.jets; k++) waterJet(buf, x, z, Math.PI / 4 + (k * Math.PI * 2) / F.jets + 0.3, F.jetFrom, F.jetTo, F.basinY, F.jetPeak, 0.13);
    // Sparkle where each curtain lands (the basin's ring and a small one in the big bowl).
    sparkleRing(buf, x, F.basinY + 0.004, z, lipB + F.flare - 0.16, lipB + F.flare + 0.24, 12);
    sparkleRing(buf, x, F.bowlY + 0.004, z, lipT + F.topFlare - 0.06, F.bowlR - 0.02, 10);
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
  // SQ 13 DEC: the fountain's CURTAINS (kind 1 with aWater.x >= 1, see waterCurtain) after the shared look: bright and nearly solid at the
  // lip, softer toward the foot, with standing ribbons round the ring (the shared look's streaks run down through them) and a white
  // foam skirt where they land. The plain falls of other places keep the shared look untouched (their aWater.x is 0).
  const centre = new THREE.Vector2(fountain?.x ?? 0, fountain?.z ?? 0);
  const shared = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => {
    shared.call(material, sh, r);
    sh.uniforms.uFountainC = { value: centre };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uFountainC;')
      .replace(
        'totalEmissiveRadiance += wGlow;',
        `totalEmissiveRadiance += wGlow;
  if (vWater.y > 0.5 && vWater.y < 1.5 && vWater.x > 0.5) {
    float cu = clamp(vWater.x - 1.0, 0.0, 1.0);
    vec2 d = vWaterPos.xz - uFountainC;
    float ang = atan(d.y, d.x);
    float rib = 0.5 + 0.5 * sin(ang * 23.0 + sin(ang * 5.0) * 1.7);
    float lipGlow = 1.0 - smoothstep(0.0, 0.18, cu);
    float skirt = smoothstep(0.82, 1.0, cu);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.97, 1.0), (lipGlow * 0.45 + skirt * 0.5 + rib * 0.08) * (1.0 - uNight * 0.5));
    diffuseColor.a = mix(0.88, 0.5, cu) * (0.8 + 0.2 * rib) + skirt * 0.25;
  }`,
      );
  };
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
