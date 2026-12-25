// TN1 TOWN AT NIGHT (owner 4 Dec: "the whole town is a flat dark blue"): warm light pools on the cobbles instead of one uniform blue.
// Everything is a BAKED GLOW QUAD (it lights the ground under it, asLight, 25 Dec; unlit, one soft round texture, vertex colours): window light spilling into the street, lamp post
// pools, stall lantern pools, a cool bright fountain, the two big doors. No real light is added. Two meshes (west and east half, so the
// renderer culls one) and, only under ?weather=rain, one more with puddle sheen. The ambient sky light is made softer and greyer-violet with a
// warm ground bounce while it is night (the stage's own colours are restored when the square closes). Looks only; no rules here.
import * as THREE from 'three';
// SQ6 GROUND + LIGHT GRADE (shared townGrade.ts): the stage's night tint is now a pure HOUR GRADE (dawn peach, day honey, dusk amber, night
// slate-violet) for the sky, the sky / ground light and the sun, eased in; the glow pools are 30% softer, capped under white per channel, and
// burn by the grade (a little at dawn and dusk, fully at night). The hour: ?hour=H or the sky clock (?life=1); else the stage's toggle.
import {
  BUILD_CELL, FESTIVAL_STALL_UID, fountainRect, localHourOf, STALL_D, STALL_W, squareHotelDoorRect, squareTavernDoorRect, TOWN, townGradeAt, townPoolTone, type HouseFront, type SquareScene, type TownGrade, type TownRgb,
} from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { U } from '../kit.ts';
import { hourOverrideFrom } from '../realm/skyLook.ts';
import { squareFestival } from './squareFestival3d.ts';
import { castleBraziers } from './castleFront3d.ts';
import { bakedGlow } from './squareBake.ts';
import { POST_LAMP } from './stallKit3d.ts';
import { outskirtHouses } from './townOutskirts.ts';
import { ringOn } from './outerRing3d.ts';
import './outdoorEdge.css';
import { pageSearch } from '../../api/pageQuery.ts';
import { lampLevel, lampOrder, stepLampRound, type LampRound } from './joys2.ts';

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

/** TRUE COLOURS (25 Dec): a lamp pool that LIGHTS the ground (ground x (1 + pool)) instead of painting its colour over it: grass stays green, snow turns
 * a soft warm white, never a white blob. For materials with a dark-to-light map; the opacity still fades it. */
export function asLight(m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.DstColorFactor;
  m.blendDst = THREE.OneFactor;
  m.premultipliedAlpha = true; // the blend has no alpha of its own
  m.toneMapped = false;
  return m;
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
  update(dt: number, t: number, reduced: boolean): void;
  /** True while the town's grade is mostly night (the glow pools burn). */
  readonly night: boolean;
  dispose(): void;
}

/** True for the stage's NIGHT sky. SQ5 fix: three keeps colours in LINEAR space, so the day sky '#8fc9ee' has r = 0.27 there (it is 0.56
 * only in sRGB): the old test r < 0.3 called the day 'night' and the glow pools burned on sunlit stone all day. Night '#141a33' = 0.007. */
export const isNightSky = (bg: unknown): boolean => bg instanceof THREE.Color && bg.r < 0.1;

/** SQ6: the hour the town shows (null = no clock: the stage's day / night toggle picks the honey day or the night). `?hour=H` (debug,
 * screenshots) or, with the sky clock on (`?life=1`, the land's LW7 switch), the real local hour. */
export function townHour(): number | null {
  if (typeof location === 'undefined') return null;
  const forced = hourOverrideFrom(pageSearch());
  if (forced !== null) return forced;
  return lifeFlags().sky ? localHourOf(Date.now(), -new Date().getTimezoneOffset()) : null;
}

/** MW1 (owner 9 Dec): the square follows the CLOCK like the land: with an hour (the sky clock, on by default, or ?hour=H) the hour picks
 * dawn / day / dusk / night, whatever the stage's own night toggle says (the stage starts at night for the approved indoor look). Only
 * without a clock (?life=0) the stage's toggle picks the honey day or the night. */
export function townTarget(stageNight: boolean, hour: number | null, snow = false): TownGrade {
  if (hour === null) return townGradeAt(0, stageNight ? 'night' : 'day', snow);
  return townGradeAt(hour, null, snow);
}

/** MW1: the stage's tone-mapping exposure by its toggle (stage.ts setNight: 1.25 night, 1 day). The town grade's day rows are tuned for
 * exposure 1 and its night row for 1.25, so the light intensities are scaled by want / have (no renderer access needed). */
export const STAGE_EXPOSURE = { night: 1.25, day: 1 } as const;
/** The exposure a grade wants: day 1, night 1.25, in between by how dark it is (its pool strength). */
export const gradeExposure = (pools: number): number => STAGE_EXPOSURE.day + (STAGE_EXPOSURE.night - STAGE_EXPOSURE.day) * Math.max(0, Math.min(1, pools));
/** MW1: the baked glow (lamp glass, lit windows, braziers, festival bulbs) burns at this share by full daylight, 1 at night: lamps read as
 * unlit amber glass by day, the Midwinter bulbs still read as colour. */
export const GLOW_DAY_SHARE = 0.5;

/** MW1: how dark the square shows right now (0 day .. 1 night), null while no square is open. squareWorld3d.ts gives it to the water. */
let shownDark: number | null = null;
export const townDarkNow = (): number | null => shownDark;

/** The root of the scene graph above `from`. */
function rootOf(from: THREE.Object3D): THREE.Object3D {
  let o = from;
  while (o.parent) o = o.parent;
  return o;
}

/** Snow throws nearly all light back: weaker pools, and less blue in them, so blue night snow turns a soft neutral white (as on the carnival). */
const SNOW_POOL: Rgb = [0.85, 0.62, 0.4];

/** How fast the shown grade follows a new target (seconds to most of the way: a night toggle fades, the clock drifts). */
const EASE_S = 0.7;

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
  const lamps = lampRefs.map((o, k) => ({ ...o, tone: townPoolTone(o.p.rgb, o.p.k), turn: lampTurn[k]!, shown: -1 }));
  let round: LampRound = { lit: false, since: 0 };
  let firstFrame = true;
  function paintLamps(reduced: boolean): void {
    const dirty = new Set<number>();
    for (const l of lamps) {
      const v = lampLevel(round, l.turn, reduced);
      if (v === l.shown) continue;
      l.shown = v;
      const col = meshes[l.hi]!.geometry.getAttribute('color') as THREE.BufferAttribute;
      for (let q = 0; q < 4; q++) col.setXYZ(l.qi * 4 + q, l.tone[0] * v, l.tone[1] * v, l.tone[2] * v);
      dirty.add(l.hi);
    }
    for (const hi of dirty) (meshes[hi]!.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  // SQ6 HOUR GRADE (TOWN 10 DEC: its own piece, createHourGrade, so the town park grades by the same clock).
  const snow = squareFestival()?.snow ?? false;
  const grade = createHourGrade(parent, hour, snow);
  if (snow) mat.color.setRGB(...SNOW_POOL);

  return {
    get night() {
      return grade.dark > 0.5;
    },
    update(dt, t, reduced) {
      grade.update(dt);
      const c = grade.grade!;
      const dark = grade.dark;
      shownDark = dark;
      round = stepLampRound(round, dark, dt, firstFrame);
      firstFrame = false;
      paintLamps(reduced);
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

/** SQ6 HOUR GRADE as its own piece (TOWN 10 DEC: the square and the town park share it). While updated it puts the hour's sky, sky /
 *  ground light and sun over the stage's (found from `anchor`'s scene once it is in one), eased in; restore() gives the stage its own back.
 *  The stage writes a NEW sky colour object on every day / night switch, so a sky that is not ours means "the stage switched": read night or
 *  day from it, keep its values for the way out, put ours in. */
export interface HourGrade {
  /** 0 day .. 1 night (the grade's pool strength) as shown now; before the first update the stage's toggle. */
  readonly dark: number;
  /** The grade shown now (null before the first update). */
  readonly grade: TownGrade | null;
  update(dt: number): void;
  restore(): void;
}

export function createHourGrade(anchor: THREE.Object3D, hour: () => number | null = townHour, snow = false): HourGrade {
  let sc: THREE.Scene | null = null;
  let hemi: THREE.HemisphereLight | null = null;
  let sun: THREE.DirectionalLight | null = null;
  const sky = new THREE.Color();
  let stageNight = true;
  let saved: { bg: THREE.Scene['background']; hemi: THREE.Color; ground: THREE.Color; hemiI: number; sun: THREE.Color; sunI: number } | null = null;
  let cur: TownGrade | null = null;

  function find(): void {
    if (sc) return;
    const root = rootOf(anchor);
    if (!(root as THREE.Scene).isScene) return;
    sc = root as THREE.Scene;
    sc.traverse((o) => {
      if (!hemi && (o as THREE.HemisphereLight).isHemisphereLight) hemi = o as THREE.HemisphereLight;
      if (!sun && (o as THREE.DirectionalLight).isDirectionalLight) sun = o as THREE.DirectionalLight;
    });
  }

  function adopt(): void {
    find();
    const bg = sc?.background;
    if (!sc || bg === sky || !(bg instanceof THREE.Color) || !hemi || !sun) return;
    const h = hemi as THREE.HemisphereLight;
    const s = sun as THREE.DirectionalLight;
    stageNight = isNightSky(bg);
    saved = { bg, hemi: h.color.clone(), ground: h.groundColor.clone(), hemiI: h.intensity, sun: s.color.clone(), sunI: s.intensity };
    sc.background = sky;
  }

  // SOFT EDGE OUTDOORS (23 Dec, outdoorEdge.css): the page darkens the corners a little wherever this clock light is on (square, park, wood).
  const edge = (on: boolean): void => {
    if (typeof document !== 'undefined' && document.body.classList.contains('hour-lit') !== on) document.body.classList.toggle('hour-lit', on);
  };

  const ease = (a: TownRgb, b: TownRgb, k: number): TownRgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

  return {
    get dark() {
      return Math.max(0, Math.min(1, cur ? cur.pools : stageNight ? 1 : 0));
    },
    get grade() {
      return cur;
    },
    update(dt) {
      adopt();
      const target = townTarget(stageNight, hour(), snow);
      const k = cur ? 1 - Math.exp(-Math.max(0, dt) / EASE_S) : 1;
      const c: TownGrade = cur
        ? { ...target, sky: ease(cur.sky, target.sky, k), hemi: ease(cur.hemi, target.hemi, k), ground: ease(cur.ground, target.ground, k), sun: ease(cur.sun, target.sun, k), hemiI: cur.hemiI + (target.hemiI - cur.hemiI) * k, sunI: cur.sunI + (target.sunI - cur.sunI) * k, pools: cur.pools + (target.pools - cur.pools) * k }
        : target;
      cur = c;
      const dark = Math.max(0, Math.min(1, c.pools));
      if (saved && hemi && sun) {
        edge(true);
        const h = hemi as THREE.HemisphereLight;
        const s = sun as THREE.DirectionalLight;
        // MW1: the stage keeps its own exposure (night 1.25 by default); the lights make up the difference to what this grade wants.
        const ex = gradeExposure(dark) / (stageNight ? STAGE_EXPOSURE.night : STAGE_EXPOSURE.day);
        sky.setRGB(c.sky[0], c.sky[1], c.sky[2], THREE.SRGBColorSpace);
        h.color.setRGB(c.hemi[0], c.hemi[1], c.hemi[2], THREE.SRGBColorSpace);
        h.groundColor.setRGB(c.ground[0], c.ground[1], c.ground[2], THREE.SRGBColorSpace);
        h.intensity = c.hemiI * ex;
        s.color.setRGB(c.sun[0], c.sun[1], c.sun[2], THREE.SRGBColorSpace);
        s.intensity = c.sunI * ex;
      }
    },
    restore() {
      if (!saved || !hemi || !sun || !sc) return;
      edge(false);
      if (sc.background === sky) sc.background = saved.bg;
      (hemi as THREE.HemisphereLight).color.copy(saved.hemi);
      (hemi as THREE.HemisphereLight).groundColor.copy(saved.ground);
      (hemi as THREE.HemisphereLight).intensity = saved.hemiI;
      (sun as THREE.DirectionalLight).color.copy(saved.sun);
      (sun as THREE.DirectionalLight).intensity = saved.sunI;
      saved = null;
    },
  };
}
