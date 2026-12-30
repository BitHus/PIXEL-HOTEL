// Each discovery grows on its original ground, with a flower bud that opens when found.
import { getCell, getFurnitureType, groundAt, type LandmarkDef, type LandmarkSpot, R2_CLAY, R2_HEATH, R2_MOSS, R2_SAND, R_AIR, R_GRASS, R_STONE, REALM_CHUNK, type RealmGrid, type RealmPlot, type RealmState, realmTreeAt, topSolid } from '@pixel-hotel/shared';
import { type BoxPart, SOFT_BOX_TRIS } from './boxBatch.ts';

/** A dressing part: a box in world coordinates; `lift` brightens it (the tips of a crystal). */
export interface LandmarkPart extends BoxPart {
  lift?: number;
}

/** G2-2: every part is a SOFT box (chamfered edges, the chunky rounded look; boxBatch.ts softBoxGeometry): its triangles. */
export const LANDMARK_PART_TRIS = SOFT_BOX_TRIS;
/** The triangle budget per model (ART-ISLAND-LOOKS items 3-5, 7-9; G2-2 soft parts: the stones, gate, cairn and marker got room). */
export const LANDMARK_TRIS: Readonly<Record<string, number>> = { well: 500, path: 400, standing_stones: 700, ruined_mill: 900, watch_ruin: 600, cairn: 400, hollow_oak: 0, marker: 176 };
/** The card opens only for a landmark the avatar stands this near (columns, Chebyshev to its plot); a far tap stays a walk. Look only. */
export const LANDMARK_NEAR = 12;
/** An open card closes when the avatar is this far from its landmark (columns). */
export const LANDMARK_CARD_AWAY = 16;
/** The layer checks for changed ground at this interval (ms). */
export const LANDMARK_RECHECK_MS = 300;
/** Ring distance of the found marker from the plot (the hollow oak's crown is wide). */
export const MARKER_RING: Readonly<Record<string, number>> = { hollow_oak: 2 };
/** A tap within this many CSS px of a landmark's (or its marker's) screen point opens the card. */
export const LANDMARK_TAP_PX = 36;
/** The tap pop: 1 -> 1 + LANDMARK_POP -> 1 over LANDMARK_POP_MS (art doc item 10). */
export const LANDMARK_POP = 0.08;
export const LANDMARK_POP_MS = 150;

export interface Pt3 {
  x: number;
  y: number;
  z: number;
}

/** One landmark's still dressing: parts, the point a tap aims at, the base point a pop scales around, a cull box. */
export interface LandmarkDressing {
  parts: LandmarkPart[];
  tap: Pt3;
  base: Pt3;
  top: number;
}

const P = (x: number, y: number, z: number, sx: number, sy: number, sz: number, pal: LandmarkPart['pal'], more: Partial<LandmarkPart> = {}): LandmarkPart => ({ x, y, z, sx, sy, sz, pal, ...more });

/** Water, excavation and construction displace the decoration. Never put it on a player roof. */
function standAt(g: RealmGrid, x: number, z: number, realm?: RealmState | null): number {
  const t = topSolid(g, x, z);
  if (t <= 0 || t !== groundAt(g.gen, g.seed, x, z) || getCell(g, x, t + 1, z) !== R_AIR) return -1;
  // Every growth stage, including a stump, reserves its column.
  if (realm && (realm.plants[`${x},${t},${z}`] || realmTreeAt(realm, g, { x, y: t, z }, 0))) return -1;
  return [R_GRASS, R_STONE, R2_CLAY, R2_MOSS, R2_SAND, R2_HEATH].includes(getCell(g, x, t, z)) ? t + 1 : -1;
}

/** All pieces fit in one column. The iris grows on the spring bank. The oak has its own tree. */
export function landmarkDressing(g: RealmGrid, s: LandmarkSpot, realm?: RealmState | null): LandmarkDressing | null {
  const kind = s.def.spot;
  if (kind === 'hollow_oak') return null;
  const x = s.plot.x0 + (s.plot.w >> 1) + 0.5;
  const z = s.plot.z0 + (s.plot.d >> 1) + 0.5 + (kind === 'well' ? 1 : 0);
  const y = standAt(g, Math.floor(x), Math.floor(z), realm);
  if (y < 0) return null;
  const parts: LandmarkPart[] = [];
  const add = (dx: number, dy: number, dz: number, w: number, h: number, d: number, pal: LandmarkPart['pal'], more: Partial<LandmarkPart> = {}) =>
    parts.push(P(x + dx, y + dy, z + dz, w, h, d, pal, more));
  add(0, 0.055, 0, 0.82, 0.11, 0.62, 'forest', { ry: -0.16 });
  if (kind === 'standing_stones') {
    add(-0.18, 0.22, -0.04, 0.45, 0.4, 0.5, 'slate', { rz: 0.14 });
    add(0.18, 0.18, 0.14, 0.44, 0.34, 0.45, 'steel');
    for (const [dx, height, tilt] of [[-0.18, 0.59, 0.28], [0.02, 0.97, -0.05], [0.23, 0.47, -0.24]] as const) {
      add(dx, 0.2 + height / 2, -0.05, 0.2, height, 0.25, 'silver', { rz: tilt, ry: 0.25 });
      add(dx - Math.sin(tilt) * height / 2, height + 0.17, -0.05, 0.16, 0.18, 0.2, 'white', { rz: 0.65, lift: 1.12 });
    }
  } else if (kind === 'watch_ruin') {
    for (const [dx, dz, h] of [[-0.14, -0.08, 0.66], [0.22, 0.18, 0.32]] as const) {
      add(dx, h / 2, dz, h * 0.3, h, h * 0.3, 'cream');
      add(dx, h, dz, h * 0.93, h * 0.42, h * 0.88, 'crimson');
      add(dx, h * 1.15, dz, h * 0.65, h * 0.24, h * 0.65, 'red');
      add(dx + 0.04, h * 1.27, dz, 0.1, 0.04, 0.09, 'cream');
    }
    add(-0.25, 0.72, 0.205, 0.1, 0.08, 0.035, 'cream');
  } else if (kind === 'ruined_mill') {
    add(-0.07, 0.38, -0.08, 0.57, 0.65, 0.61, 'green', { ry: 0.26 });
    add(0.22, 0.29, 0.08, 0.42, 0.46, 0.49, 'forest', { rz: -0.2 });
    add(-0.21, 0.25, 0.22, 0.43, 0.4, 0.3, 'lime');
    for (const [dx, h, dz] of [[-0.18, 0.72, -0.03], [0.12, 0.57, 0.22], [-0.08, 0.36, 0.38], [0.29, 0.34, 0.33]] as const) {
      add(dx, h, dz, 0.15, 0.19, 0.14, 'red');
      add(dx, h + 0.105, dz, 0.065, 0.045, 0.065, 'walnut');
    }
  } else {
    for (const [dx, height, dz] of [[-0.19, 0.84, -0.08], [0.19, 0.57, 0.12]] as const) {
      add(dx, height / 2, dz, 0.055, height, 0.055, 'green');
      if (kind !== 'path') add(dx * 1.4, 0.24, dz + 0.06, 0.095, 0.52, 0.1, 'lime', { rz: -dx * 2 });
      if (kind === 'cairn') {
        add(dx, height + 0.12, dz, 0.14, 0.37, 0.14, 'walnut');
        add(dx, height + 0.32, dz, 0.035, 0.11, 0.035, 'sand');
      } else {
        const iris = kind === 'well';
        add(dx, height, dz, 0.38, 0.18, 0.35, iris ? 'navy' : 'crimson');
        add(dx, height + 0.08, dz, 0.28, 0.15, 0.31, iris ? 'sky' : 'red', { ry: 0.6 });
        add(dx, height + 0.16, dz, 0.14, 0.07, 0.14, 'butter');
      }
    }
  }
  return { parts, tap: { x, y: y + 0.57, z }, base: { x, y, z }, top: y + 1.36 };
}

/** A free column on the ring outside the plot, away from player paving. */
export function markerSpot(g: RealmGrid, plot: RealmPlot, ring = 1, realm?: RealmState | null): Pt3 | null {
  const x0 = plot.x0 - ring;
  const z0 = plot.z0 - ring;
  const x1 = plot.x0 + plot.w - 1 + ring;
  const z1 = plot.z0 + plot.d - 1 + ring;
  const cells: [number, number][] = [];
  const mx = plot.x0 + (plot.w >> 1);
  for (let x = mx; x <= x1; x++) cells.push([x, z1]);
  for (let z = z1 - 1; z >= z0; z--) cells.push([x1, z]);
  for (let x = x1 - 1; x >= x0; x--) cells.push([x, z0]);
  for (let z = z0 + 1; z <= z1; z++) cells.push([x0, z]);
  for (let x = x0 + 1; x < mx; x++) cells.push([x, z1]);
  for (const [x, z] of cells) {
    const y = standAt(g, x, z, realm);
    if (y < 0) continue;
    return { x, y, z };
  }
  return null;
}

/** A small bud unfurls into a golden bloom on discovery. */
export function markerParts(at: Pt3, found: boolean): LandmarkPart[] {
  const x = at.x + 0.5;
  const z = at.z + 0.5;
  const y = at.y;
  const parts = [P(x, y + 0.25, z, 0.06, 0.5, 0.06, 'forest'), P(x - 0.1, y + 0.2, z, 0.24, 0.1, 0.14, 'green', { rz: -0.52 })];
  if (!found) return [...parts, P(x, y + 0.5, z, 0.15, 0.23, 0.15, 'lime')];
  return [...parts, P(x, y + 0.55, z, 0.4, 0.16, 0.38, 'gold'), P(x, y + 0.65, z, 0.21, 0.12, 0.21, 'butter')];
}

/** The tap card of a landmark: its name, its lore line, and found or how to find it. */
export function landmarkCard(def: LandmarkDef, found: boolean): { title: string; line: string; status: string } {
  const reward = def.gift ? getFurnitureType(def.gift).name : def.xp === false ? null : 'XP';
  // What it gives is said before the walk, not only after it.
  const how = def.spot === 'path' ? 'Pave to the poppies with stone or planks.' : 'Walk up to it.';
  const gives = reward ? `${how} Reward: ${reward}.` : `${how} Nothing to collect.`;
  const done = reward ? `Found. Already awarded: ${reward}.` : 'Found. A scenic spot with no item to collect.';
  return { title: def.name, line: def.line, status: found ? done : gives };
}

/** Nearest landmark point on screen within LANDMARK_TAP_PX of `p` (only shown points count); -1 = none. */
export function pickLandmarkOnScreen(points: readonly { x: number; y: number; shown: boolean }[], p: { x: number; y: number }, radius = LANDMARK_TAP_PX): number {
  let best = -1;
  let bd = radius * radius;
  points.forEach((q, i) => {
    if (!q.shown) return;
    const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    if (d <= bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

/** The pop scale `ms` after a tap (1 outside the pop; reduced motion = no pop). */
export function popScale(ms: number, still: boolean): number {
  if (still || ms < 0 || ms >= LANDMARK_POP_MS) return 1;
  return 1 + LANDMARK_POP * Math.sin((ms / LANDMARK_POP_MS) * Math.PI);
}

/** Triangles a landmark's dressing costs. */
export function dressingTris(d: LandmarkDressing | null): number {
  if (!d) return 0;
  return (d.parts.length) * LANDMARK_PART_TRIS;
}

/** The most parts the whole landmark layer can draw (seven landmarks + markers). */
export const LANDMARK_PARTS_MAX = 96;
/** The whole layer (every dressing + every marker) at most: 96 soft parts = 4,224 triangles, ONE draw call (G2-2; 1,152 as plain boxes). */
export const LANDMARK_LAYER_TRIS = LANDMARK_PARTS_MAX * LANDMARK_PART_TRIS;
/** A found marker's parts; an unfound one has 3. */
export const MARKER_PARTS_MAX = 4;

/** An axis box in world blocks (the 3D side makes a THREE.Box3 of it). */
export interface PlanBox {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}

/** One landmark of the layer: its dressing (null = the tree itself or a changed stamp), marker column, tap point, chunk cull box. */
export interface LandmarkEntry {
  spot: LandmarkSpot;
  dressing: LandmarkDressing | null;
  marker: Pt3 | null;
  tap: Pt3;
  box: PlanBox;
}

/** The cull box: every column chunk the plot and its marker ring touch. */
export function landmarkBox(plot: RealmPlot, ring: number, yLow: number, yHigh: number): PlanBox {
  const pad = ring + 1;
  const c = (v: number): number => Math.floor(v / REALM_CHUNK);
  return {
    x0: c(plot.x0 - pad) * REALM_CHUNK,
    y0: yLow - 1,
    z0: c(plot.z0 - pad) * REALM_CHUNK,
    x1: (c(plot.x0 + plot.w - 1 + pad) + 1) * REALM_CHUNK,
    y1: yHigh + 1,
    z1: (c(plot.z0 + plot.d - 1 + pad) + 1) * REALM_CHUNK,
  };
}

/** The whole landmark layer of a land as the grid holds it now (list order of the rules). */
export function planLandmarks(g: RealmGrid, spots: readonly LandmarkSpot[], realm?: RealmState | null): LandmarkEntry[] {
  return spots.map((spot) => {
    const ring = MARKER_RING[spot.def.spot] ?? 1;
    const dressing = landmarkDressing(g, spot, realm);
    const marker = markerSpot(g, spot.plot, ring, realm);
    const mx = spot.plot.x0 + (spot.plot.w >> 1);
    const mz = spot.plot.z0 + (spot.plot.d >> 1);
    const ground = Math.max(0, topSolid(g, mx, mz));
    // No dressing (the hollow oak, a changed stamp): a tap aims at the marker flower, else just above the middle of the plot.
    const tap = dressing?.tap ?? (marker ? { x: marker.x + 0.5, y: marker.y + 0.55, z: marker.z + 0.5 } : { x: mx + 0.5, y: ground + 2, z: mz + 0.5 });
    const low = Math.min(dressing?.base.y ?? ground, marker?.y ?? ground, ground);
    const high = Math.max(dressing?.top ?? ground + 2, (marker?.y ?? ground) + 1.5, tap.y);
    return { spot, dressing, marker, tap, box: landmarkBox(spot.plot, ring, low, high) };
  });
}

/** Chebyshev distance from a point to a plot (0 inside), in columns. */
export function plotAway(plot: RealmPlot, x: number, z: number): number {
  return Math.max(plot.x0 - x, x - (plot.x0 + plot.w), plot.z0 - z, z - (plot.z0 + plot.d), 0);
}

/** Box parts an entry draws: its dressing when `dressed`, and its marker. */
export function entryParts(e: LandmarkEntry, dressed = true): number {
  return (dressed && e.dressing ? e.dressing.parts.length : 0) + (e.marker ? MARKER_PARTS_MAX : 0);
}

/** Triangles of the whole layer with everything in view. */
export function layerTris(entries: readonly LandmarkEntry[]): number {
  return entries.reduce((n, e) => n + entryParts(e), 0) * LANDMARK_PART_TRIS;
}
