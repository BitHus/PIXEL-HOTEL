// PURE (soundZone3d.test.ts): LW4 AREA SOUND. Which sound bed the island plays where you stand: soundZoneAt(land, x, z) -> lake, coast,
// pine (hills of +3 or more, or the pine region), stones, mill, or null (the plain outdoor bed). The land comes in as a small sampler
// (AreaLand) so the maths is testable without a world; areaLandOf builds one from the gen 2 world (surface map, ground heights, regions,
// landmarks). ZoneHold keeps a zone from flapping on an edge. Nothing here plays sound: audio3d.ts does.
import { baseCell, footprintOf, groundAt, islandGen, R_WATER, REALM_GROUND_Y, REALM_ISLAND_SEA, REALM_ISLAND_WOBBLE, realmLandmarks, SHOWPIECES_ON_OWN_LAND, regionAt } from '@pixel-hotel/shared';
import type { SoundZone } from '../../audio/ambienceMix.ts';

export type { SoundZone };

/** Columns (Chebyshev) from a lake, river or pond to hear it. */
export const ZONE_LAKE_R = 4;
/** Columns from the open sea to hear the surf. */
export const ZONE_COAST_R = 4;
/** Columns from the standing stones or the mill. */
export const ZONE_SITE_R = 5;
/** A column this many blocks above the base ground counts as a hill (pine wind). */
export const ZONE_HILL_ABOVE = 3;
/** A new zone must hold this long (ms) before the bed changes (no flapping on an edge). */
export const ZONE_HOLD_MS = 700;

export interface AreaMark {
  kind: 'stones' | 'mill';
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface AreaLand {
  w: number;
  d: number;
  /** 0 sea, 1 land, 2 lake, 3 river (gen 2 World2.surface); outside the footprint counts as sea. */
  surfaceAt(x: number, z: number): number;
  /** Ground height of a column. */
  heightAt(x: number, z: number): number;
  regionAt(x: number, z: number): string;
  marks: readonly AreaMark[];
  groundY: number;
}

const inside = (l: AreaLand, x: number, z: number): boolean => x >= 0 && z >= 0 && x < l.w && z < l.d;
const surface = (l: AreaLand, x: number, z: number): number => (inside(l, x, z) ? l.surfaceAt(x, z) : 0);

/** True when a water or sea column (surface in `kinds`) lies within r columns (Chebyshev). */
function near(l: AreaLand, x: number, z: number, r: number, kinds: readonly number[]): boolean {
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (kinds.includes(surface(l, x + dx, z + dz))) return true;
  return false;
}

/** The zone of a column (floor the position first). Priority: stones, mill, lake, coast, pine; else null. */
export function soundZoneAt(l: AreaLand, x: number, z: number): SoundZone | null {
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  const markNear = (k: AreaMark['kind']): boolean => l.marks.some((m) => m.kind === k && cx >= m.x0 - ZONE_SITE_R && cx <= m.x1 + ZONE_SITE_R && cz >= m.z0 - ZONE_SITE_R && cz <= m.z1 + ZONE_SITE_R);
  if (markNear('stones')) return 'stones';
  if (markNear('mill')) return 'mill';
  if (near(l, cx, cz, ZONE_LAKE_R, [2, 3])) return 'lake';
  if (!inside(l, cx, cz) || near(l, cx, cz, ZONE_COAST_R, [0])) return 'coast';
  if (l.regionAt(cx, cz) === 'pine' || l.heightAt(cx, cz) >= l.groundY + ZONE_HILL_ABOVE) return 'pine';
  return null;
}

/** Holds the zone until a different one has stood for ZONE_HOLD_MS (time passed in). */
/** Generic since D19: the land's SoundZone by default, the tavern's IndoorZone (indoorZones3d.ts) too. */
export class ZoneHold<Z extends string = SoundZone> {
  private shown: Z | null = null;
  private cand: Z | null = null;
  private since = 0;

  update(zone: Z | null, nowMs: number): Z | null {
    if (zone === this.shown) {
      this.cand = zone;
      return this.shown;
    }
    if (zone !== this.cand) {
      this.cand = zone;
      this.since = nowMs;
    }
    if (nowMs - this.since >= ZONE_HOLD_MS) this.shown = zone;
    return this.shown;
  }

  reset(): void {
    this.shown = null;
    this.cand = null;
  }
}

const landCache = new Map<string, AreaLand>();

/** Water this close to the footprint edge is the open sea (the generator keeps REALM_ISLAND_SEA columns of sea, the coast wobbles by REALM_ISLAND_WOBBLE). */
const SEA_RING = REALM_ISLAND_SEA + REALM_ISLAND_WOBBLE;

/**
 * 0 sea, 1 land, 2 lake / river / pond from the public terrain functions: a column is water when the cell above its ground is water; water
 * in the outer SEA_RING of the footprint is sea, any other water is a lake or river (a river that reaches the sea stays a river inland).
 * Built once per seed (96 x 96 columns).
 */
function surfaceMap(gen: number, seed: number, w: number, d: number): Uint8Array {
  const s = new Uint8Array(w * d);
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      const wet = baseCell(gen, seed, x, groundAt(gen, seed, x, z) + 1, z) === R_WATER;
      const rim = Math.min(x, z, w - 1 - x, d - 1 - z);
      s[z * w + x] = !wet ? 1 : rim < SEA_RING ? 0 : 2;
    }
  return s;
}

/** The sampler of a gen 2 island (cached per generator and seed), a home island or a wild world; gen 1 lands have no zones (null). */
export function areaLandOf(gen: number, seed: number): AreaLand | null {
  if (!islandGen(gen)) return null;
  const sd = seed >>> 0;
  const key = `${gen}:${sd}`;
  const hit = landCache.get(key);
  if (hit) return hit;
  const { w, d } = footprintOf(gen);
  const surf = surfaceMap(gen, sd, w, d);
  const marks: AreaMark[] = [];
  for (const m of SHOWPIECES_ON_OWN_LAND.landmarks ? realmLandmarks(gen, sd) : []) {
    const kind = m.def.spot === 'standing_stones' ? 'stones' : gen !== 2 && m.def.spot === 'ruined_mill' ? 'mill' : null;
    if (kind) marks.push({ kind, x0: m.plot.x0, z0: m.plot.z0, x1: m.plot.x0 + m.plot.w - 1, z1: m.plot.z0 + m.plot.d - 1 });
  }
  const g = { gen, seed: sd };
  const land: AreaLand = {
    w,
    d,
    surfaceAt: (x, z) => surf[z * w + x] ?? 0,
    heightAt: (x, z) => groundAt(gen, sd, x, z),
    regionAt: (x, z) => regionAt(g, x, z),
    marks,
    groundY: REALM_GROUND_Y,
  };
  if (landCache.size > 4) landCache.clear();
  landCache.set(key, land);
  return land;
}
