// THE PARK AND ITS WOOD, the lie of the land (pure, no scene): ground height, the ragged river bank, the pond's shore, and where every tree, bush, tuft and
// boulder of the scenery stands. Asks shared/src/woodsLayout.ts what is open, path and river, so the picture and the walk rule always agree:
// scenery that stands up (trees, boulders, bushes) only grows on blocked ground, grass and flowers anywhere off the path.
import { pathDist, pondInside, riverEdge, terrainAt, WOODS, WOODS_NODES, woodsBlocked, woodsBridge, woodsJetty, woodsOpenness, type Point } from '@pixel-hotel/shared';
import { groundY as pondGroundY, POND_WATERLINE } from '../outdoors/lakeScene.ts';
import { PARK_PINE } from '../outdoors/parkWinter3d.ts';
import { type WoodKind, woodHash } from '../outdoors/woodlandKit.ts';

/** The drawn ground reaches this far past the room (cells). */
export const LAND_PAD = 12;
/** The water's surface and the river bed (world y; the walked ground is 0). */
export const RIVER_Y = -0.42;
const BED_Y = -1.05;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const POND = WOODS.pond;
const pondLevel = (x: number, z: number): number =>
  terrainAt({ x: Math.max(0, Math.min(POND.w - 0.01, x)) * 32, y: Math.max(0, Math.min(POND.h - 0.01, z)) * 32 });
/** Cells to the pond's drawn shore (its terrain levels go up one a cell). */
const pondEdge = (x: number, z: number): number => POND_WATERLINE - pondLevel(x, z) + Math.max(0, -pondInside(x, z));

/** Cells to the drawn water edge, river or pond: the river's rule with a ragged bank (never more than 0.3 off). */
export function bankEdge(x: number, z: number): number {
  const river = riverBank(x, z);
  return pondInside(x, z) > -3 ? Math.min(river, pondEdge(x, z)) : river;
}
export function riverBank(x: number, z: number): number {
  return riverEdge(x, z) + 0.17 * Math.sin(x * 1.9 + z * 0.8) + 0.11 * Math.sin(x * 4.1 - z * 1.3 + 1);
}

/** Ground height: flat where you walk, down into the river, up into wooded rises deep in the forest. */
export function groundY(x: number, z: number): number {
  if (pondInside(x, z) >= 0) return pondLevel(x, z) > 1 ? pondGroundY(pondLevel(x, z)) : 0;
  const e = bankEdge(x, z);
  if (e < 0.4) return BED_Y * smooth(0.4, -1.1, e);
  const deep = Math.min(e - 1, -woodsOpenness(x, z) - 1.2);
  if (deep <= 0) return 0;
  return smooth(0, 7, deep) * (1.1 + 0.5 * Math.sin(x * 0.31 + 1) * Math.cos(z * 0.27)) + 0.07 * Math.sin(x * 1.7) * Math.sin(z * 1.5) * clamp01(deep);
}

export interface Growth { kind: WoodKind; v: number; x: number; y: number; z: number; yaw: number; s: number; tone: number;
  /** Stands behind others: the light version of the same tree. */
  far?: boolean }
export interface Spot { x: number; y: number; z: number; k: number }
export interface WoodsScatter {
  /** Trees and bushes of the forest (they stand on blocked ground, or past the room). */
  growth: Growth[];
  /** Tall grass and ferns (walk through them). */
  grass: Growth[];
  boulders: Spot[];
  flowers: Spot[];
  reeds: Spot[];
  pads: Spot[];
}

const inRoom = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < WOODS.w && z < WOODS.h;
const nearNode = (x: number, z: number, r: number): boolean => WOODS_NODES.some((n) => Math.hypot(n.x / 32 - x, n.y / 32 - z) < r);

/** Which trees grow here: spruces up north and on the rises, leaf trees in the south, birches along the river. */
function treeKind(x: number, z: number, h: number): WoodKind {
  if (bankEdge(x, z) < 3.2 && h < 0.45) return 'birch';
  // Round the pond and the lawn it stays a friendly park: leaf trees.
  const north = clamp01((34 - z) / 14) * 0.55 * smooth(8, 17, z) + 0.25 * Math.sin(x * 0.22 + z * 0.13);
  if (h < 0.22 + north) return 'spruce';
  if (h > 0.9 && z < 30) return 'apple'; // a few old fruit trees round the lawn
  return h > 0.62 ? 'round' : 'tall';
}

/** Trees deeper in the wood than this (cells from the open ground) are the light version: only their tops show between the first rows. */
const FAR_OPEN = -2.2;
export function woodsScatter(): WoodsScatter {
  const out: WoodsScatter = { growth: [], grass: [], boulders: [], flowers: [], reeds: [], pads: [] };
  const bridge = woodsBridge();
  const jetty = woodsJetty();
  const atWood = (x: number, z: number, m: number): boolean =>
    (x > bridge.c - m && x < bridge.c + bridge.w + m && z > bridge.r - m && z < bridge.r + bridge.h + m) || (x > jetty.c - m && x < jetty.c + jetty.w + m && z > jetty.r - m && z < jetty.r + jetty.h + m);
  const lo = -LAND_PAD + 0.5;
  // The forest: a jittered grid, tight at the edge you see, wider and bigger in the deep.
  const STEP = 1.5;
  for (let j = 0; lo + j * STEP < WOODS.h + LAND_PAD; j++) {
    for (let i = 0; lo + i * STEP < WOODS.w + LAND_PAD; i++) {
      const h = (k: number): number => woodHash(i, j, k);
      const x = lo + (i + (j % 2) * 0.5 + (h(1) - 0.5) * 0.7) * STEP;
      const z = lo + (j + (h(2) - 0.5) * 0.7) * STEP;
      const open = woodsOpenness(x, z);
      const edge = bankEdge(x, z);
      if (open > -0.35 || edge < 1 || pathDist(x, z) < 2.8 || nearNode(x, z, 1.25) || atWood(x, z, 1.2) || Math.hypot(x - PARK_PINE.x, z - PARK_PINE.z) < 2.4) continue;
      if (inRoom(x, z) && !woodsBlocked(Math.floor(x), Math.floor(z))) continue;
      if (open < -4.5 && h(3) < 0.68) continue;
      if (open > -0.95 && h(9) < 0.35) continue; // calm (24 Dec): the edge breathes, no closed row of bushes
      const y = groundY(x, z) - 0.04;
      // The edge steps up: bushes first, then young trees, then the tall ones.
      if (open > -0.95) {
        out.growth.push({ kind: h(4) < 0.1 ? 'berry' : h(4) < 0.24 ? 'bloom' : h(4) < 0.42 ? 'fern' : 'bush', v: Math.floor(h(5) * 3), x, y, z, yaw: h(6) * 6.28, s: 0.85 + h(7) * 0.45, tone: 0.92 + h(8) * 0.2 });
        continue;
      }
      const s = (open > -2 ? 0.82 : open < -4.5 ? 1.36 : 1.02) * (0.88 + h(7) * 0.28);
      // Now and then a crooked one where you can see it: a leaning oak, up north a wind-blown pine.
      const usual = treeKind(x, z, h(4));
      const kind = open > -2.6 && h(10) < 0.07 ? (usual === 'spruce' ? 'windpine' : 'bent') : usual;
      out.growth.push({ kind, v: Math.floor(h(5) * 3), x, y, z, yaw: h(6) * 6.28, s, tone: 0.86 + h(8) * 0.24, far: open < FAR_OPEN });
    }
  }
  // The meadow floor (calm, 24 Dec): open grass stays open; tufts only along the forest edge, the bank and in a few drifts, flowers in small beds.
  for (let j = 0; j < WOODS.h * 1.25; j++) {
    for (let i = 0; i < WOODS.w * 1.25; i++) {
      const h = (k: number): number => woodHash(i, j, 40 + k);
      const x = (i + h(1)) / 1.25;
      const z = (j + h(2)) / 1.25;
      const open = woodsOpenness(x, z);
      const edge = bankEdge(x, z);
      const p = pathDist(x, z);
      if (open < -0.5 || edge < 0.35 || p < 1.25 || nearNode(x, z, 0.75) || atWood(x, z, 0.5)) continue;
      const drift = Math.sin(x * 0.7 + 1.3) * Math.sin(z * 0.6 + 0.4) + 0.5 * Math.sin(x * 1.9 - z * 1.4);
      const bed = Math.sin(x * 0.42 + 2) * Math.sin(z * 0.47 + 1);
      const want = 0.3 * smooth(0.9, -0.2, open) + 0.16 * smooth(0.7, 1.2, drift) + 0.16 * smooth(1.1, 0.5, edge);
      if (h(3) < want) out.grass.push({ kind: 'grass', v: Math.floor(h(5) * 3), x, y: 0, z, yaw: h(6) * 6.28, s: 0.75 + h(7) * 0.6, tone: 0.95 + h(8) * 0.35 });
      else if (h(4) < 0.3 * smooth(0.6, 0.9, bed)) out.flowers.push({ x, y: 0, z, k: h(9) });
    }
  }
  // Along the river: boulders at the water's edge (they stand in the blocked strip), reeds in the shallows, lily pads in the pool.
  for (let i = 0; i < 420; i++) {
    const h = (k: number): number => woodHash(i, 7, 80 + k);
    const x = -LAND_PAD + h(1) * (WOODS.w + 2 * LAND_PAD);
    const side = h(2) < 0.5 ? -1 : 1;
    let z = WOODS.river.mid + side * 9;
    for (let n = 0; n < 60 && riverEdge(x, z) > (i % 3 === 0 ? 0.05 : i % 3 === 1 ? -0.35 : -1.1 - h(4)); n++) z -= side * 0.16;
    if (atWood(x, z, 0.9)) continue;
    if (i % 3 === 0) {
      const big = 0.22 + h(5) * h(5) * 0.42;
      const free = inRoom(x, z) && !woodsBlocked(Math.floor(x), Math.floor(z));
      if (h(3) < 0.26) out.boulders.push({ x, y: Math.min(0, groundY(x, z)) - 0.05, z, k: free ? Math.min(0.24, big) : big });
    } else if (i % 3 === 1) {
      if (h(3) < 0.75 && Math.sin(x * 0.55) > -0.25) out.reeds.push({ x, y: groundY(x, z), z, k: h(5) });
    } else if (x > 1 && x < 16 && h(3) < 0.95) out.pads.push({ x, y: RIVER_Y + 0.02, z, k: h(5) });
  }
  // A few mossy boulders half in the trees, bigger round the ore outcrop.
  for (let i = 0; i < 90; i++) {
    const h = (k: number): number => woodHash(i, 9, 120 + k);
    const x = h(1) * WOODS.w;
    const z = h(2) * WOODS.h;
    const open = woodsOpenness(x, z);
    const ore = Math.hypot(x - 40, z - 22) < 9;
    if (open > -0.3 || open < -1.4 || bankEdge(x, z) < 1 || !woodsBlocked(Math.floor(x), Math.floor(z)) || nearNode(x, z, 1.4) || (!ore && h(3) < 0.6)) continue;
    out.boulders.push({ x, y: groundY(x, z) - 0.08, z, k: ore ? 0.55 + h(5) * 0.6 : 0.4 + h(5) * 0.35 });
  }
  return out;
}

/** The land as numbers a shader can ask (R = cells to the path, G = to the water's edge, B = open ground left), `per` texels a cell. */
export function landField(per = 2): { data: Float32Array; w: number; h: number } {
  const w = (WOODS.w + 2 * LAND_PAD) * per;
  const h = (WOODS.h + 2 * LAND_PAD) * per;
  const data = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / per - LAND_PAD;
      const z = (j + 0.5) / per - LAND_PAD;
      data.set([Math.min(9, pathDist(x, z)), Math.max(-6, Math.min(9, bankEdge(x, z))), Math.max(-6, Math.min(6, woodsOpenness(x, z))), 1], (j * w + i) * 4);
    }
  }
  return { data, w, h };
}

/** True when a thing (px) stands between the camera and the avatar, inside the see-through hole (radius in cells). */
export function inCutHole(at: Point, me: Point, yaw: number, pitchTan: number, r: number, y = 1.2): boolean {
  const dx = (at.x - me.x) / 32;
  const dz = (at.y - me.y) / 32;
  const along = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if (along < 0.4) return false;
  const across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  return Math.hypot(across, (y - 0.6 - along * pitchTan) * Math.cos(Math.atan(pitchTan))) < r;
}
