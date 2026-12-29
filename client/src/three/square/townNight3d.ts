// TN1 TOWN AT NIGHT (owner 4 Dec: "the whole town is a flat dark blue"): warm light pools on the cobbles instead of one uniform blue.
// Everything is a BAKED GLOW QUAD (it lights the ground under it, asLight, 25 Dec; unlit, one soft round texture, vertex colours): window light spilling into the street, lamp post
// pools, stall lantern pools, a cool bright fountain, the two big doors. No real light is added. Two meshes (west and east half, so the
// renderer culls one) and, only under ?weather=rain, one more with puddle sheen. The ambient sky light is made softer and greyer-violet with a
// warm ground bounce while it is night (the stage's own colours are restored when the square closes). Looks only; no rules here.
import * as THREE from 'three';
import { asLight, createHourGrade, isNightSky, townHour } from './hourGrade.ts';
export * from './hourGrade.ts';
// SQ6 GROUND + LIGHT GRADE (shared townGrade.ts): the stage's night tint is now a pure HOUR GRADE (dawn peach, day honey, dusk amber, night
// slate-violet) for the sky, the sky / ground light and the sun, eased in; the glow pools are 30% softer, capped under white per channel, and
// burn by the grade (a little at dawn and dusk, fully at night). The hour: ?hour=H or the sky clock (?life=1); else the stage's toggle.
import {
  BUILD_CELL, FESTIVAL_STALL_UID, fountainRect, localHourOf, STALL_D, STALL_W, squareHotelDoorRect, squareTavernDoorRect, TOWN, townGradeAt, townPoolTone, type HouseFront, type Point, type SquareScene, type TownGrade, type TownRgb,
} from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { squareFestival } from './squareFestival3d.ts';
import { castleBraziers } from './castleFront3d.ts';
import { bakedGlow } from './squareBake.ts';
import { nearCut } from '../nature/paint3d.ts';
import { POST_LAMP } from './stallKit3d.ts';
import { outskirtHouses } from './townOutskirts.ts';
import { ringOn } from './outerRing3d.ts';
import { LAMP_FADE_S, LAMP_GAP_S, lampLevel, lampOrder, lampTrim, stepLampRound, type LampRound } from './joys2.ts';

export type Rgb = readonly [number, number, number];
export type PoolKind = 'lamp' | 'window' | 'stall' | 'fountain' | 'door' | 'brazier';

/** One glow quad on the ground: centre (world units), size along x and z, colour, strength. */
export interface Pool {
  kind: PoolKind;
  x: number;
  z: number;
  w: number;
  d: number;
  rgb: Rgb;
  k: number;
}

const LAMP: Rgb = [1, 0.74, 0.38];
const CANDLE: Rgb = [1, 0.8, 0.45];
const HEARTH: Rgb = [1, 0.58, 0.28];
const WATER: Rgb = [0.5, 0.82, 1];
/** SQ5: your tavern's open door spills the warmest light of the town (deeper amber than any window, never white). */
export const TAVERN_DOOR: Rgb = [1, 0.5, 0.2];
/** Window light along a facade every this many cells; a house is lit about this share of its windows. */
export const WINDOW_EVERY = 2.8;
export const WINDOW_LIT = 0.7;
/** How far window light reaches into the street (cells) and how wide one pool is. */
const SPILL = 1.9;

const hash = (a: number, b: number): number => {
  let h = Math.imul(a + 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
};

/** Window spill of one house: the pools along its front (pure). */
export function housePools(b: { col: number; row: number; w: number; d: number; front: HouseFront; sign?: string; typeId: string }, index: number): Pool[] {
  const out: Pool[] = [];
  const tavern = b.typeId === 'town_tavern';
  const vertical = b.front === 'left' || b.front === 'right';
  const len = vertical ? b.d : b.w;
  const n = Math.max(1, Math.round(len / WINDOW_EVERY));
  for (let i = 0; i < n; i++) {
    const r = hash(index * 31 + i, 7);
    if (!tavern && r > WINDOW_LIT) continue;
    const along = ((i + 0.5) / n) * len;
    const near = 0.45 + SPILL / 2;
    let x = b.col + b.w / 2;
    let z = b.row + b.d / 2;
    if (b.front === 'down') [x, z] = [b.col + along, b.row + b.d + near - 0.4];
    else if (b.front === 'up') [x, z] = [b.col + along, b.row - near + 0.4];
    else if (b.front === 'left') [x, z] = [b.col - near + 0.4, b.row + along];
    else [x, z] = [b.col + b.w + near - 0.4, b.row + along];
    const size = len / n;
    const warm: Rgb = r < 0.25 ? HEARTH : CANDLE;
    out.push({ kind: 'window', x, z, w: vertical ? SPILL + 0.6 : size + 0.8, d: vertical ? size + 0.8 : SPILL + 0.6, rgb: tavern ? CANDLE : warm, k: tavern ? 0.3 : b.sign ? 0.72 : 0.55 });
  }
  return out;
}

/** Every pool of the town (pure, no randomness): lamps, windows, stalls, the fountain, the two big doors. */
export function nightPools(scene: SquareScene): Pool[] {
  const out: Pool[] = [];
  for (const it of scene.items) {
    if (it.typeId === 'square_lamp') {
      out.push({ kind: 'lamp', x: it.x / U, z: (it.y - BUILD_CELL / 2) / U + 0.15, w: 5.4, d: 5.4, rgb: LAMP, k: 0.85 });
    } else if (it.typeId === 'square_stall') {
      // LANTERNS 24 DEC: an open stall's lantern hangs at its right front post, so its small pool lies there; the festival stall keeps its own.
      if (it.uid === FESTIVAL_STALL_UID) out.push({ kind: 'stall', x: it.x / U, z: it.y / U + 0.7, w: 4.2, d: 2.8, rgb: HEARTH, k: 0.62 });
      else out.push({ kind: 'stall', x: it.x / U - STALL_W / 2 + POST_LAMP.x, z: it.y / U - STALL_D + POST_LAMP.z + 0.3, w: 2.8, d: 2.4, rgb: LAMP, k: 0.9 });
    }
  }
  TOWN.buildings.forEach((b, i) => out.push(...housePools(b, i)));
  const f = fountainRect();
  if (f) out.push({ kind: 'fountain', x: f.c + f.w / 2, z: f.r + f.h / 2, w: f.w + 4.5, d: f.h + 4.5, rgb: WATER, k: 0.7 });
  const tav = squareTavernDoorRect();
  // SQ5: on the pale doorstep flags the old pool (+ the window spill on top) burned to white: one deeper amber pool, softer.
  out.push({ kind: 'door', x: (tav.x + tav.w / 2) / U, z: tav.y / U + 1.1, w: 4.2, d: 3.0, rgb: TAVERN_DOOR, k: 0.45 });
  const hot = squareHotelDoorRect();
  out.push({ kind: 'door', x: (hot.x + hot.w / 2) / U, z: hot.y / U + 1.5, w: 6, d: 3.6, rgb: CANDLE, k: 0.9 });
  // SQ4: the castle gate's two wall braziers throw a firelight pool each on the cobbles in front of the drum towers (the gate is shut: no
  // light from inside it).
  const gate = TOWN.exits.find((e) => e.id === 'north');
  // The raised flower beds stand right in front of the towers, so each pool leans in toward the gate walk.
  if (gate) for (const b of castleBraziers(gate.col)) out.push({ kind: 'brazier', x: b.x + Math.sign(gate.col - b.x) * 0.7, z: b.z + 0.5, w: 3.6, d: 2.6, rgb: HEARTH, k: 0.7 });
  return out;
}

/** A soft round glow (a hot core, a long falloff) as a small DataTexture: no canvas needed. */
export function glowTexture(): THREE.DataTexture {
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.min(1, Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2);
      const v = Math.max(0, 1 - r);
      const g = Math.round(255 * Math.min(1, v * v * (0.55 + 1.6 * v * v)));
      data.set([g, g, g, 255], (y * n + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** A flat quad per pool (positions y = LIFT, uv 0..1, vertex colour = rgb * k), merged. */
export function poolGeometry(pools: readonly Pool[], lift = 0.04): THREE.BufferGeometry {
  const pos = new Float32Array(pools.length * 12);
  const col = new Float32Array(pools.length * 12);
  const uv = new Float32Array(pools.length * 8);
  const idx = new Uint32Array(pools.length * 6);
  pools.forEach((p, i) => {
    const x0 = p.x - p.w / 2;
    const x1 = p.x + p.w / 2;
    const z0 = p.z - p.d / 2;
    const z1 = p.z + p.d / 2;
    pos.set([x0, lift, z0, x1, lift, z0, x1, lift, z1, x0, lift, z1], i * 12);
    uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
    // SQ6: softened (-30%) and capped per channel: additive on pale stone never burns to white.
    const tone = townPoolTone(p.rgb, p.k);
    for (let v = 0; v < 4; v++) col.set(tone, i * 12 + v * 3);
    // counter-clockwise seen from above (+y normal)
    idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Rain puddles (?weather=rain): small dark-glass ovals on free cells plus a long thin reflection under every lamp. Pure. */
export function puddlePools(scene: SquareScene, free: (c: number, r: number) => boolean, cols: number, rows: number): Pool[] {
  const out: Pool[] = [];
  for (let tries = 0; out.length < 16 && tries < 400; tries++) {
    const c = 1 + Math.floor(hash(tries, 3) * (cols - 2));
    const r = 1 + Math.floor(hash(tries, 5) * (rows - 2));
    if (!free(c, r) || !free(c + 1, r) || !free(c, r + 1)) continue;
    out.push({ kind: 'lamp', x: c + 0.5 + hash(tries, 9) * 0.6, z: r + 0.5 + hash(tries, 11) * 0.6, w: 1.5 + hash(tries, 13) * 1.1, d: 0.9 + hash(tries, 17) * 0.6, rgb: [0.55, 0.7, 0.95], k: 0.5 });
  }
  for (const it of scene.items) if (it.typeId === 'square_lamp') out.push({ kind: 'lamp', x: it.x / U, z: (it.y - BUILD_CELL / 2) / U + 1.4, w: 0.7, d: 2.6, rgb: LAMP, k: 0.9 });
  return out;
}

export interface TownNight {
  /** `keeper` = the lamps the lamplighter walks round now (px), null = it is not out: at dusk those wait for it. */
  update(dt: number, t: number, reduced: boolean, keeper?: readonly Point[] | null): void;
  /** The lamplighter is at this lamp (px): a dark one lights, a burning one is trimmed. */
  tend(lamp: Point): void;
  /** True while the town's grade is mostly night (the glow pools burn). */
  readonly night: boolean;
  dispose(): void;
}

/** MW1: the baked glow (lamp glass, lit windows, braziers, festival bulbs) burns at this share by full daylight, 1 at night: lamps read as
 * unlit amber glass by day, the Midwinter bulbs still read as colour. */
export const GLOW_DAY_SHARE = 0.5;

/** Under this height of the sinking castle side its torches are out of sight, and so is their light. */
export const TORCH_SINK = 2.4;

/** MW1: how dark the square shows right now (0 day .. 1 night), null while no square is open. squareWorld3d.ts gives it to the water. */
let shownDark: number | null = null;
export const townDarkNow = (): number | null => shownDark;

/** Snow throws nearly all light back: weaker pools, and less blue in them, so blue night snow turns a soft neutral white (as on the carnival). */
const SNOW_POOL: Rgb = [0.85, 0.62, 0.4];

export function createTownNight(parent: THREE.Object3D, scene: SquareScene, w: number, rain: boolean, free: (c: number, r: number) => boolean, rows: number, hour: () => number | null = townHour): TownNight {
  const group = new THREE.Group();
  group.name = 'town-night';
  const map = glowTexture();
  const mat = asLight(new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, fog: false }));
  const owned: { dispose(): void }[] = [map, mat];
  // TOWN 10 DEC (tester L5): the houses outside the walls spill window light too (they stood dark at night); same quads, no extra call.
  // CS-1 OUTER RING: the outskirt houses are gone with the ring (outerRing3d.ts), so are their window pools.
  const pools = [...nightPools(scene), ...(ringOn() ? [] : outskirtHouses(w, rows, TOWN.exits).flatMap((o, i) => housePools(o.b, 200 + i)))];
  const halves = [pools.filter((p) => p.x < w / 2), pools.filter((p) => p.x >= w / 2)];
  const meshes = halves.map((list, i) => {
    const geo = poolGeometry(list);
    owned.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.name = `town-night-${i}`;
    m.renderOrder = 4;
    m.castShadow = false;
    m.receiveShadow = false;
    group.add(m);
    return m;
  });
  // Puddles only in the rain: their own mesh and material (a cooler tint, shimmering faster).
  let wetMat: THREE.MeshBasicMaterial | null = null;
  if (rain) {
    const geo = poolGeometry(puddlePools(scene, free, w, rows), 0.05);
    wetMat = mat.clone();
    wetMat.blending = THREE.AdditiveBlending; // a puddle's sheen is a reflection on top, not light on the ground
    wetMat.premultipliedAlpha = false;
    owned.push(geo, wetMat);
    const m = new THREE.Mesh(geo, wetMat);
    m.name = 'town-puddles';
    m.renderOrder = 5;
    group.add(m);
    meshes.push(m);
  }
  parent.add(group);

  // D27 (IDEAS-14DEC F8): at dusk the plaza lamps' pools light ONE BY ONE, round the fountain from the north (joys2.ts). Only the lamp
  // quads' vertex colours change (no extra draw call); written only while a lamp is between off and on.
  const f = fountainRect();
  const lampCentre = f ? { x: f.c + f.w / 2, z: f.r + f.h / 2 } : { x: w / 2, z: rows / 2 };
  const lampRefs = halves.flatMap((list, hi) => list.map((p, qi) => ({ p, hi, qi })).filter((o) => o.p.kind === 'lamp'));
  const lampTurn = lampOrder(lampRefs.map((o) => o.p), lampCentre);
  const lamps = lampRefs.map((o, k) => ({ ...o, tone: townPoolTone(o.p.rgb, o.p.k), turn: lampTurn[k]!, from: lampTurn[k]! * LAMP_GAP_S, trim: Infinity, shown: -1 }));
  /** The lamp at a point (px) of the town. */
  const lampAt = (p: Point) => lamps.find((l) => Math.hypot(l.p.x - p.x / U, l.p.z - p.y / U) < 0.6);
  let round: LampRound = { lit: false, since: 0 };
  let firstFrame = true;
  function paintLamps(reduced: boolean): void {
    const dirty = new Set<number>();
    for (const l of lamps) {
      const v = lampLevel(round, l.turn, reduced, l.from) * (reduced ? 1 : lampTrim(l.trim));
      if (v === l.shown) continue;
      l.shown = v;
      const col = meshes[l.hi]!.geometry.getAttribute('color') as THREE.BufferAttribute;
      for (let q = 0; q < 4; q++) col.setXYZ(l.qi * 4 + q, l.tone[0] * v, l.tone[1] * v, l.tone[2] * v);
      dirty.add(l.hi);
    }
    for (const hi of dirty) (meshes[hi]!.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  // 29 DEC: the light under the gate's torches goes out with them when the castle side sinks (squareWorld3d.ts hides the fires at this height).
  const torches = halves.flatMap((list, hi) => list.map((p, qi) => ({ p, hi, qi })).filter((o) => o.p.kind === 'brazier'));
  let torchesOn = true;
  function paintTorches(on: boolean): void {
    if (on === torchesOn) return;
    torchesOn = on;
    for (const o of torches) {
      const tone = townPoolTone(o.p.rgb, on ? o.p.k : 0);
      const col = meshes[o.hi]!.geometry.getAttribute('color') as THREE.BufferAttribute;
      for (let q = 0; q < 4; q++) col.setXYZ(o.qi * 4 + q, tone[0], tone[1], tone[2]);
      col.needsUpdate = true;
    }
  }

  // SQ6 HOUR GRADE (TOWN 10 DEC: its own piece, createHourGrade, so the town park grades by the same clock).
  const snow = squareFestival()?.snow ?? false;
  const grade = createHourGrade(parent, hour, snow);
  if (snow) mat.color.setRGB(...SNOW_POOL);

  return {
    get night() {
      return grade.dark > 0.5;
    },
    tend(p) {
      const l = lampAt(p);
      if (!l || !round.lit) return;
      if (l.from === Infinity) l.from = round.since;
      else if (round.since - l.from > LAMP_FADE_S) l.trim = 0;
    },
    update(dt, t, reduced, keeper = null) {
      grade.update(dt);
      const c = grade.grade!;
      const dark = grade.dark;
      shownDark = dark;
      const wasLit = round.lit;
      round = stepLampRound(round, dark, dt, firstFrame);
      if (round.lit && !wasLit) {
        for (const l of lamps) l.from = l.turn * LAMP_GAP_S;
        if (!firstFrame) for (const p of keeper ?? []) { const l = lampAt(p); if (l) l.from = Infinity; }
      }
      for (const l of lamps) {
        l.trim += dt;
        if (!keeper && l.from === Infinity) l.from = round.since; // it went home: the rest light by themselves
      }
      firstFrame = false;
      paintLamps(reduced);
      paintTorches(nearCut() > TORCH_SINK);
      bakedGlow.color.setScalar(GLOW_DAY_SHARE + (1 - GLOW_DAY_SHARE) * dark);
      const flick = reduced ? 1 : 0.95 + 0.035 * Math.sin(t * 2.3) + 0.02 * Math.sin(t * 5.9 + 1);
      mat.opacity = Math.min(1, c.pools) * flick;
      if (wetMat) wetMat.opacity = (c.pools > 0.5 ? 0.9 : 0.35) * (reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 3.4));
      for (const m of meshes) m.visible = m.name === 'town-puddles' ? true : mat.opacity > 0.01;
    },
    dispose() {
      grade.restore();
      shownDark = null;
      bakedGlow.color.setScalar(1);
      group.removeFromParent();
      for (const o of owned) o.dispose();
    },
  };
}
