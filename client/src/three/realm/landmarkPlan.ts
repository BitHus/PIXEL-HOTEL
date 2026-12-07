// LW8 LANDMARK DRESSING + FOUND MARKER + TAP CARD, the PURE part (docs/PLAN-LIVELY-WORLDS-4DEC.md LW8, art doc docs/ART-ISLAND-LOOKS.md
// items 3-5, 9, 10; owner YES LW-Q4). The landmarks are BLOCK STAMPS of the shipped gen 2 generator (never edited); this file adds small
// code-built DRESSING over each stamp (never a replacement): the old well gets a windlass, rope and banded bucket, the gate (path pride) a
// hanging sign + two pennants, the standing stones rounded caps, mossy skirts, cyan rune plates and an altar candle, the ruined mill a
// timber post with two whole sails and two stubs that turn slowly + millstones. Each landmark also gets a FOUND MARKER beside it (stone,
// pole, pennant: up and gold once found, furled grey before) and a tap card (name, lore line, found or how to find it). A stamp that was
// changed (its anchor blocks are gone) loses its dressing; the marker stays. LW8 3D (4 Dec): the watch ruin (crenels on its corners, a
// pole with a crimson pennant, moss, rubble) and the marsh cairn (cap stones, a moss collar, a timber arm with a hanging lantern) have
// rule rows now (shared landmarks.json, xp false) and are dressed here too. planLandmarks = the whole layer of a land (dressing, marker,
// tap point, chunk cull box per landmark); layerParts = what is drawn. Boxes only, world coordinates, Endesga names. No three.js. The 3D
// side is realmLandmarks3d.ts.
import { getCell, type LandmarkDef, type LandmarkSpot, pavedColumn, R2_COBBLE, R2_PLANKS, R2_THATCH, R_AIR, R_STONE, R_WATER, REALM_CHUNK, type RealmGrid, type RealmPlot, topSolid } from '@pixel-hotel/shared';
import { type BoxPart, SOFT_BOX_TRIS } from './boxBatch.ts';

/** A dressing part: a box in world coordinates; `lift` brightens it (a candle flame, a faint rune glow). */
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
/** The layer checks its stamps again this often (ms): a dug stamp loses its dressing, a marker moves off a built column. */
export const LANDMARK_RECHECK_MS = 2000;
/** Ring distance of the found marker from the plot (the hollow oak's crown is wide). */
export const MARKER_RING: Readonly<Record<string, number>> = { hollow_oak: 2 };
/** A tap within this many CSS px of a landmark's (or its marker's) screen point opens the card. */
export const LANDMARK_TAP_PX = 36;
/** The mill's sails turn this fast (rad / s). */
export const MILL_SPIN = 0.25;
/** The tap pop: 1 -> 1 + LANDMARK_POP -> 1 over LANDMARK_POP_MS (art doc item 10). */
export const LANDMARK_POP = 0.08;
export const LANDMARK_POP_MS = 150;

export interface Pt3 {
  x: number;
  y: number;
  z: number;
}

/** One landmark's still dressing: parts, the point a tap aims at, the mill hub (sails), the base point a pop scales around, a cull box. */
export interface LandmarkDressing {
  parts: LandmarkPart[];
  tap: Pt3;
  hub: Pt3 | null;
  base: Pt3;
  top: number;
}

const P = (x: number, y: number, z: number, sx: number, sy: number, sz: number, pal: LandmarkPart['pal'], more: Partial<LandmarkPart> = {}): LandmarkPart => ({ x, y, z, sx, sy, sz, pal, ...more });

/** The old well (3 x 3 stamp: brick ring, two plank posts at the middle row, a thatch beam on top): windlass, crank, rope, bucket. */
function well(g: RealmGrid, r: RealmPlot): LandmarkDressing | null {
  const x0 = r.x0;
  const cz = r.z0 + 1;
  const y0 = topSolid(g, x0, cz) - 3;
  if (getCell(g, x0, y0 + 3, cz) !== R2_THATCH || getCell(g, x0, y0 + 1, cz) !== R2_PLANKS || getCell(g, x0 + 2, y0 + 1, cz) !== R2_PLANKS) return null;
  const z = cz + 0.5;
  return {
    parts: [
      P(x0 + 1.5, y0 + 2.6, z, 1.04, 0.16, 0.16, 'oak'),
      P(x0 + 3.07, y0 + 2.6, z, 0.16, 0.06, 0.06, 'steel'),
      P(x0 + 3.13, y0 + 2.47, z, 0.05, 0.22, 0.05, 'walnut'),
      P(x0 + 1.5, y0 + 2.05, z, 0.04, 0.95, 0.04, 'sand'),
      P(x0 + 1.5, y0 + 1.4, z, 0.3, 0.3, 0.3, 'oak'),
      P(x0 + 1.5, y0 + 1.46, z, 0.32, 0.06, 0.32, 'gold'),
    ],
    tap: { x: x0 + 1.5, y: y0 + 2.2, z },
    hub: null,
    base: { x: x0 + 1.5, y: y0, z },
    top: y0 + 4,
  };
}

/** The gate (5 x 3 stamp: stone posts at the ends of the middle row, a plank beam on top): a hanging sign + a pennant on each end. */
function gate(g: RealmGrid, r: RealmPlot): LandmarkDressing | null {
  const x0 = r.x0;
  const zr = r.z0 + 1;
  const y0 = topSolid(g, x0 + 2, zr) - 3;
  if (getCell(g, x0 + 2, y0 + 3, zr) !== R2_PLANKS || getCell(g, x0, y0, zr) !== R_STONE) return null;
  const z = zr + 0.5;
  const mid = x0 + r.w / 2;
  const parts: LandmarkPart[] = [
    P(mid - 0.35, y0 + 2.88, z, 0.03, 0.26, 0.03, 'steel'),
    P(mid + 0.35, y0 + 2.88, z, 0.03, 0.26, 0.03, 'steel'),
    P(mid, y0 + 2.6, z, 1.0, 0.32, 0.08, 'oak'),
    P(mid, y0 + 2.6, z, 0.8, 0.12, 0.1, 'crimson'),
  ];
  for (const [px, side] of [
    [x0 + 0.5, 1],
    [x0 + r.w - 0.5, -1],
  ] as const) {
    parts.push(P(px, y0 + 4.25, z, 0.06, 0.5, 0.06, 'walnut'));
    parts.push(P(px + side * 0.21, y0 + 4.38, z, 0.36, 0.2, 0.03, 'crimson'));
  }
  return { parts, tap: { x: mid, y: y0 + 2.6, z }, hub: null, base: { x: mid, y: y0, z }, top: y0 + 4.6 };
}

/** The standing stones (5 x 5 stamp: four stone columns 2-3 high, a cobble altar in the middle): caps, moss skirts, rune plates, a candle. */
function stones(g: RealmGrid, r: RealmPlot): LandmarkDressing | null {
  const cx = r.x0 + (r.w >> 1);
  const cz = r.z0 + (r.d >> 1);
  const y0 = topSolid(g, cx, cz);
  if (getCell(g, cx, y0, cz) !== R2_COBBLE) return null;
  const parts: LandmarkPart[] = [];
  let top = y0 + 1;
  for (const [dx, dz] of [
    [0, 1],
    [1, 4],
    [4, 3],
    [3, 0],
  ] as const) {
    const x = r.x0 + dx;
    const z = r.z0 + dz;
    let h = 0;
    while (h < 4 && getCell(g, x, y0 + h, z) === R_STONE) h++;
    if (h === 0) continue; // a broken stone: no dressing on it
    top = Math.max(top, y0 + h);
    parts.push(P(x + 0.5, y0 + h + 0.04, z + 0.5, 1.08, 0.2, 1.08, 'silver'));
    parts.push(P(x + 0.5, y0 + 0.05, z + 0.5, 1.1, 0.18, 1.1, 'forest'));
    // The rune faces the altar (the main axis toward the middle).
    const ox = cx - x;
    const oz = cz - z;
    const alongX = Math.abs(ox) >= Math.abs(oz);
    const fx = alongX ? Math.sign(ox) : 0;
    const fz = alongX ? 0 : Math.sign(oz);
    parts.push(P(x + 0.5 + fx * 0.52, y0 + h * 0.55, z + 0.5 + fz * 0.52, alongX ? 0.04 : 0.36, 0.5, alongX ? 0.36 : 0.04, 'cyan', { lift: 1.25 }));
  }
  parts.push(P(cx + 0.5, y0 + 1.12, cz + 0.5, 0.12, 0.24, 0.12, 'cream'));
  parts.push(P(cx + 0.5, y0 + 1.3, cz + 0.5, 0.07, 0.1, 0.07, 'gold', { lift: 1.6 }));
  return { parts, tap: { x: cx + 0.5, y: y0 + 1.5, z: cz + 0.5 }, hub: null, base: { x: cx + 0.5, y: y0, z: cz + 0.5 }, top: top + 0.3 };
}

/** The ruined mill (5 x 5 stamp: cobble floor, broken walls with stone corners): a timber post, a hub (the sails turn), millstones. */
function mill(g: RealmGrid, r: RealmPlot): LandmarkDressing | null {
  const cx = r.x0 + (r.w >> 1);
  const cz = r.z0 + (r.d >> 1);
  const y0 = topSolid(g, cx, cz) + 1;
  if (getCell(g, cx, y0 - 1, cz) !== R2_COBBLE || getCell(g, r.x0, y0, r.z0) !== R_STONE || getCell(g, cx, y0, cz) !== R_AIR) return null;
  const hub = { x: cx + 0.5, y: y0 + 4.1, z: cz + 0.5 + 0.3 };
  return {
    parts: [
      P(cx + 0.5, y0 + 2.2, cz + 0.5, 0.36, 4.4, 0.36, 'walnut'),
      P(hub.x, hub.y, hub.z, 0.34, 0.34, 0.34, 'oak'),
      P(cx + 1.5, y0 + 0.12, cz + 0.5, 0.8, 0.24, 0.8, 'silver'),
      P(cx + 0.5, y0 + 0.1, cz + 1.5, 0.7, 0.2, 0.7, 'steel', { ry: 0.4 }),
    ],
    tap: { x: cx + 0.5, y: y0 + 3, z: cz + 0.5 },
    hub,
    base: { x: cx + 0.5, y: y0, z: cz + 0.5 },
    top: y0 + 6.6,
  };
}

/** The mill's sails at `angle` (rad): two whole sails with cloth and two broken stubs, in the plane in front of the hub. */
export function millSails(hub: Pt3, angle: number): LandmarkPart[] {
  const out: LandmarkPart[] = [];
  const z = hub.z + 0.2;
  for (let i = 0; i < 4; i++) {
    const t = angle + (i * Math.PI) / 2;
    const whole = i % 2 === 0;
    const L = whole ? 2.2 : 0.8;
    const dx = Math.sin(t);
    const dy = Math.cos(t);
    out.push(P(hub.x + dx * (L / 2 + 0.1), hub.y + dy * (L / 2 + 0.1), z, 0.1, L, 0.06, 'oak', { rz: -t }));
    if (whole) {
      const c = 0.3 + L * 0.55;
      out.push(P(hub.x + dx * c + dy * 0.2, hub.y + dy * c - dx * 0.2, z - 0.02, 0.4, L * 0.75, 0.03, 'cream', { rz: -t }));
    }
  }
  return out;
}

/** The eight columns round a 3 x 3 plot's middle, corners first (the watch ruin's wall). */
const RING: readonly (readonly [number, number, boolean])[] = [
  [0, 0, true],
  [2, 0, true],
  [2, 2, true],
  [0, 2, true],
  [1, 0, false],
  [2, 1, false],
  [1, 2, false],
  [0, 1, false],
];

/**
 * The watch ruin (3 x 3 stamp: a cobble floor, broken cobble walls 2-4 high round an open middle): a pale crenel on each standing
 * corner, a pole with a crimson pennant on the tallest wall, moss at the foot of the two lowest walls, a fallen stone inside.
 */
function watchRuin(g: RealmGrid, r: RealmPlot): LandmarkDressing | null {
  const cx = r.x0 + 1;
  const cz = r.z0 + 1;
  const y0 = topSolid(g, cx, cz) + 1;
  if (getCell(g, cx, y0 - 1, cz) !== R2_COBBLE) return null;
  const walls = RING.map(([dx, dz, corner]) => {
    const x = r.x0 + dx;
    const z = r.z0 + dz;
    let h = 0;
    while (h < 4 && getCell(g, x, y0 + h, z) === R2_COBBLE) h++;
    return { x, z, h, corner };
  }).filter((w) => w.h > 0 && getCell(g, w.x, y0 + w.h, w.z) === R_AIR);
  if (walls.length < 3) return null; // the walls are gone: no tower to dress
  const parts: LandmarkPart[] = [];
  let tall = walls[0]!;
  for (const w of walls) {
    if (w.h > tall.h) tall = w;
    if (w.corner && w.h >= 2) parts.push(P(w.x + 0.5, y0 + w.h + 0.16, w.z + 0.5, 0.6, 0.4, 0.6, 'silver'));
  }
  const low = [...walls].sort((a, b) => a.h - b.h).slice(0, 2);
  for (const w of low) parts.push(P(w.x + 0.5, y0 + 0.05, w.z + 0.5, 1.1, 0.18, 1.1, 'forest'));
  // The pole stands on the tallest wall, through its crenel when that wall is a corner.
  const py = y0 + tall.h;
  parts.push(P(tall.x + 0.5, py + 0.85, tall.z + 0.5, 0.09, 1.7, 0.09, 'walnut'));
  parts.push(P(tall.x + 0.5 + 0.26, py + 1.52, tall.z + 0.5, 0.44, 0.26, 0.03, 'crimson'));
  parts.push(P(cx + 0.62, y0 + 0.14, cz + 0.4, 0.42, 0.28, 0.36, 'slate', { ry: 0.5 }));
  return { parts, tap: { x: cx + 0.5, y: y0 + 1.4, z: cz + 0.5 }, hub: null, base: { x: cx + 0.5, y: y0, z: cz + 0.5 }, top: py + 1.8 };
}

/**
 * The marsh cairn (3 x 3 stamp: a stone column 3 high, a cobble foot on its four sides): two rounded cap stones, a moss collar, and a
 * timber arm with a hanging lantern (the one warm accent; a column cut down to one block keeps only its cap).
 */
function cairn(g: RealmGrid, r: RealmPlot): LandmarkDressing | null {
  const cx = r.x0 + 1;
  const cz = r.z0 + 1;
  const t = topSolid(g, cx, cz);
  let h = 0;
  while (h < 3 && getCell(g, cx, t - h, cz) === R_STONE) h++;
  if (h === 0) return null;
  const y0 = t - h + 1;
  const x = cx + 0.5;
  const z = cz + 0.5;
  const parts: LandmarkPart[] = [P(x, t + 1.2, z, 0.78, 0.44, 0.78, 'silver', { ry: 0.5 }), P(x - 0.05, t + 1.56, z + 0.04, 0.48, 0.3, 0.48, 'steel', { ry: 0.2 })];
  if (h >= 2) {
    parts.push(P(x, y0 + 1.08, z, 1.1, 0.16, 1.1, 'forest'));
    const lx = cx + 1.42;
    if (getCell(g, cx + 1, t, cz) === R_AIR) {
      parts.push(P(cx + 1.02, t + 0.78, z, 0.96, 0.1, 0.1, 'walnut'));
      parts.push(P(lx, t + 0.62, z, 0.03, 0.24, 0.03, 'steel'));
      parts.push(P(lx, t + 0.48, z, 0.28, 0.06, 0.28, 'walnut'));
      parts.push(P(lx, t + 0.34, z, 0.2, 0.22, 0.2, 'gold', { lift: 1.5 }));
      parts.push(P(lx, t + 0.21, z, 0.28, 0.05, 0.28, 'walnut'));
    }
  }
  return { parts, tap: { x, y: t + 0.4, z }, hub: null, base: { x, y: y0, z }, top: t + 1.8 };
}

/** The dressing of a landmark as this grid holds it (null = none: the hollow oak is the tree itself, or the stamp was changed). */
export function landmarkDressing(g: RealmGrid, s: LandmarkSpot): LandmarkDressing | null {
  switch (s.def.spot) {
    case 'well':
      return well(g, s.plot);
    case 'path':
      return gate(g, s.plot);
    case 'standing_stones':
      return stones(g, s.plot);
    case 'ruined_mill':
      return mill(g, s.plot);
    case 'watch_ruin':
      return watchRuin(g, s.plot);
    case 'cairn':
      return cairn(g, s.plot);
    default:
      return null;
  }
}

/** A column a marker can stand on: its stand height (top solid + 1), or -1 (water, no room, nothing). */
function standAt(g: RealmGrid, x: number, z: number): number {
  const t = topSolid(g, x, z);
  if (t < 0) return -1;
  if (getCell(g, x, t + 1, z) !== R_AIR || getCell(g, x, t + 2, z) !== R_AIR || getCell(g, x, t, z) === R_WATER) return -1;
  return t + 1;
}

/**
 * Where the found marker stands: the first free column on the ring `ring` columns outside the plot, starting at the middle of the south
 * side and going round. Columns `avoid` names (the road: a pole never stands in the gateway) are taken only when no other is free. Null =
 * no free column on the ring.
 */
export function markerSpot(g: RealmGrid, plot: RealmPlot, ring = 1, avoid?: (x: number, z: number) => boolean): Pt3 | null {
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
  let second: Pt3 | null = null;
  for (const [x, z] of cells) {
    const y = standAt(g, x, z);
    if (y < 0) continue;
    if (!avoid?.(x, z)) return { x, y, z };
    second ??= { x, y, z };
  }
  return second;
}

/** The found marker's parts at its column: stone, pole, and the pennant up in gold (found) or furled grey low on the pole (not yet). */
export function markerParts(at: Pt3, found: boolean): LandmarkPart[] {
  const x = at.x + 0.5;
  const z = at.z + 0.5;
  const base = [P(x, at.y + 0.13, z, 0.42, 0.26, 0.4, 'silver'), P(x, at.y + 0.78, z, 0.09, 1.3, 0.09, 'walnut')];
  if (!found) return [...base, P(x + 0.06, at.y + 0.6, z, 0.1, 0.44, 0.11, 'slate')];
  // Found (G2-2): the pennant up in gold and a small oak plaque on the stone's front (the camera side).
  return [...base, P(x + 0.22, at.y + 1.24, z, 0.38, 0.26, 0.04, 'gold', { lift: 1.15 }), P(x, at.y + 0.17, z + 0.22, 0.28, 0.16, 0.04, 'oak')];
}

/** The tap card of a landmark: its name, its lore line, and found or how to find it. */
export function landmarkCard(def: LandmarkDef, found: boolean): { title: string; line: string; status: string } {
  const how = def.spot === 'path' ? 'Pave the road from your door to the gate, then stand here.' : 'Walk up to it to find it.';
  return { title: def.name, line: def.line, status: found ? 'Found' : how };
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

/** Triangles a landmark's dressing costs (the mill counts its sails). */
export function dressingTris(d: LandmarkDressing | null): number {
  if (!d) return 0;
  return (d.parts.length + (d.hub ? millSails(d.hub, 0).length : 0)) * LANDMARK_PART_TRIS;
}

/** The most parts the whole landmark layer can draw (seven landmarks + markers). */
export const LANDMARK_PARTS_MAX = 96;
/** The whole layer (every dressing + every marker) at most: 96 soft parts = 4,224 triangles, ONE draw call (G2-2; 1,152 as plain boxes). */
export const LANDMARK_LAYER_TRIS = LANDMARK_PARTS_MAX * LANDMARK_PART_TRIS;
/** A found marker's parts (stone, pole, gold pennant, plaque); an unfound one has 3. */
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

/** The cull box: every column chunk the plot and its marker ring touch (one more column for the mill's sails and the cairn's arm). */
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
export function planLandmarks(g: RealmGrid, spots: readonly LandmarkSpot[]): LandmarkEntry[] {
  return spots.map((spot) => {
    const ring = MARKER_RING[spot.def.spot] ?? 1;
    const dressing = landmarkDressing(g, spot);
    const marker = markerSpot(g, spot.plot, ring, (x, z) => pavedColumn(g, x, z));
    const mx = spot.plot.x0 + (spot.plot.w >> 1);
    const mz = spot.plot.z0 + (spot.plot.d >> 1);
    const ground = Math.max(0, topSolid(g, mx, mz));
    // No dressing (the hollow oak, a changed stamp): a tap aims at the marker's pennant, else just above the middle of the plot.
    const tap = dressing?.tap ?? (marker ? { x: marker.x + 0.5, y: marker.y + 1.1, z: marker.z + 0.5 } : { x: mx + 0.5, y: ground + 2, z: mz + 0.5 });
    const low = Math.min(dressing?.base.y ?? ground, marker?.y ?? ground, ground);
    const high = Math.max(dressing?.top ?? ground + 2, (marker?.y ?? ground) + 1.5, tap.y);
    return { spot, dressing, marker, tap, box: landmarkBox(spot.plot, ring, low, high) };
  });
}

/** Chebyshev distance from a point to a plot (0 inside), in columns. */
export function plotAway(plot: RealmPlot, x: number, z: number): number {
  return Math.max(plot.x0 - x, x - (plot.x0 + plot.w), plot.z0 - z, z - (plot.z0 + plot.d), 0);
}

/** Box parts an entry draws: its dressing (+ the mill's sails) when `dressed`, and its marker. */
export function entryParts(e: LandmarkEntry, dressed = true): number {
  return (dressed && e.dressing ? e.dressing.parts.length + (e.dressing.hub ? millSails(e.dressing.hub, 0).length : 0) : 0) + (e.marker ? MARKER_PARTS_MAX : 0);
}

/** Triangles of the whole layer with everything in view. */
export function layerTris(entries: readonly LandmarkEntry[]): number {
  return entries.reduce((n, e) => n + entryParts(e), 0) * LANDMARK_PART_TRIS;
}
