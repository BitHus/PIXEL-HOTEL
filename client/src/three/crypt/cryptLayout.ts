// 3D crypt (PURE, no three.js): what the 3D view builds from a DungeonMap (shared/src/dungeon). Floor cells, the wall blocks that
// face a floor (the rest is solid rock, never drawn), wall torches, gates, props by look, the wall cut-away near the camera and
// tap picking on screen. 1 unit = one DUNGEON_BLOCK (32 px), like the rooms.
import { DUNGEON_BLOCK, torchAllowed, type DecorProp, type DungeonMap } from '@pixel-hotel/shared';

export interface Cell {
  c: number;
  r: number;
}

/** Wall height (units): taller than the avatar, cut away near the camera. */
export const CRYPT_WALL_H = 1.6;
/** A cut wall drops to this stub. */
export const CRYPT_WALL_STUB = 0.18;
/** WALLS 17 DEC: the wall block's top chamfer drop (fraction of its height): the rounded top edge; rims sit just under it. */
export const CRYPT_CHAMFER = 0.04;
/** Gate lintels sit above this height (the avatar walks under them). */
export const CRYPT_LINTEL_Y = 2.05;

const isFloor = (m: DungeonMap, c: number, r: number): boolean => c >= 0 && r >= 0 && c < m.cols && r < m.rows && m.blocks[r * m.cols + c] === 'floor';

const pitSets = new WeakMap<DungeonMap, ReadonlySet<number>>();
/** The cells of the floor's gap (26 Dec: wall to the rules, but you look across it and down into it). */
export function pitCells(m: DungeonMap): ReadonlySet<number> {
  let s = pitSets.get(m);
  if (!s) pitSets.set(m, (s = new Set(m.pits ?? [])));
  return s;
}
export const isPit = (m: DungeonMap, c: number, r: number): boolean => c >= 0 && c < m.cols && pitCells(m).has(r * m.cols + c);

/** A small integer hash (stable per cell). */
export function cellHash(c: number, r: number, salt = 0): number {
  let h = (c * 374761393 + r * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function floorCells(m: DungeonMap): Cell[] {
  const out: Cell[] = [];
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) if (isFloor(m, c, r)) out.push({ c, r });
  return out;
}

/** Wall blocks with a floor block among their 8 neighbours, and solid props' blocks are NOT walls here (they are props). */
export function wallCells(m: DungeonMap): Cell[] {
  const solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => d.r * m.cols + d.c));
  const out: Cell[] = [];
  for (let r = 0; r < m.rows; r++) {
    for (let c = 0; c < m.cols; c++) {
      if (isFloor(m, c, r) || solid.has(r * m.cols + c) || isPit(m, c, r)) continue;
      let near = false;
      for (let dr = -1; dr <= 1 && !near; dr++) for (let dc = -1; dc <= 1 && !near; dc++) if (isFloor(m, c + dc, r + dr) || isPit(m, c + dc, r + dr)) near = true;
      if (near) out.push({ c, r });
    }
  }
  return out;
}

/** WALLS 17 DEC round 2: free-standing pillars = wall cells (not solid props) whose four sides are all floor; drawn as columns. */
export function pillarCells(m: DungeonMap): Set<number> {
  const out = new Set<number>();
  for (const w of wallCells(m)) {
    if (isFloor(m, w.c - 1, w.r) && isFloor(m, w.c + 1, w.r) && isFloor(m, w.c, w.r - 1) && isFloor(m, w.c, w.r + 1)) out.add(w.r * m.cols + w.c);
  }
  return out;
}

/** RT1 (FIXLIST M-2): how far past the seen blocks the dim rock silhouettes reach (Chebyshev blocks). */
export const CRYPT_GHOST_RING = 2;

/**
 * RT1 CRYPT NOT A VOID: the rock blocks drawn as DIM silhouettes around what you have seen ("you can feel the room"): every non-floor
 * block (solid props excluded) within `ring` blocks of a seen block that is not already drawn as a real wall (`drawn`). Unseen FLOOR
 * is never drawn, so an unexplored room stays unknown (an opening in the rock hints a way on, nothing more). Row-major indexes.
 */
export function ghostCells(m: DungeonMap, seen: ReadonlySet<number>, drawn: ReadonlySet<number>, ring = CRYPT_GHOST_RING): number[] {
  const solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => d.r * m.cols + d.c));
  const out = new Set<number>();
  for (const k of seen) {
    const c0 = k % m.cols;
    const r0 = (k - c0) / m.cols;
    for (let r = r0 - ring; r <= r0 + ring; r++) {
      if (r < 0 || r >= m.rows) continue;
      for (let c = c0 - ring; c <= c0 + ring; c++) {
        if (c < 0 || c >= m.cols) continue;
        const i = r * m.cols + c;
        if (out.has(i) || drawn.has(i) || seen.has(i) || solid.has(i) || isFloor(m, c, r) || isPit(m, c, r)) continue;
        out.add(i);
      }
    }
  }
  return [...out];
}

/** Floor cells under solid props (the shared map marks them wall; the 3D view draws floor under the prop). */
export function propFloorCells(m: DungeonMap): Cell[] {
  return (m.decor ?? []).filter((d) => d.solid).map((d) => ({ c: d.c, r: d.r }));
}

/** Wall torches: a wall block with a floor block below it (its face shows to the first view), about 1 in 8, never above a chest. */
export function torchCells(m: DungeonMap): Cell[] {
  const out: Cell[] = [];
  for (let r = 0; r < m.rows; r++) {
    for (let c = 0; c < m.cols; c++) {
      if (isFloor(m, c, r) || !isFloor(m, c, r + 1) || isPit(m, c, r)) continue;
      if (m.chestBlocks && !torchAllowed({ c, r: r + 1 }, m.chestBlocks)) continue;
      if (cellHash(c, r, 5) % 8 === 3) out.push({ c, r });
    }
  }
  return out;
}

export type PropLook =
  | 'gate'
  | 'barrel'
  | 'crate'
  | 'shelf'
  | 'statue'
  | 'brazier'
  | 'sarcophagus'
  | 'fountain'
  | 'pillar'
  | 'candles'
  | 'bones'
  | 'rubble'
  | 'web'
  | 'banner'
  | 'fungus'
  | 'campfire'
  | 'door'
  | 'cluster'
  | 'bigcap'
  | 'heap'
  | 'timber'
  | 'gems'
  | 'stone';

/** The 3D look of a decor kind (dungeonThemes.json strings; a new kind falls back by keyword, else a plain stone). */
export function propLook(kind: string): PropLook {
  const k = kind.toLowerCase();
  const rules: [RegExp, PropLook][] = [
    [/^mood_cluster/, 'cluster'],
    [/^mood_bigcap/, 'bigcap'],
    [/^mood_heap/, 'heap'],
    [/^mood_timber/, 'timber'],
    [/^gem_pile/, 'gems'],
    [/^camp_rest/, 'campfire'],
    [/arch|gate/, 'gate'],
    [/vault_door|door/, 'door'],
    [/barrel|keg/, 'barrel'],
    [/crate|box/, 'crate'],
    [/shelf|library/, 'shelf'],
    [/statue|guard/, 'statue'],
    [/brazier|torch/, 'brazier'],
    [/campfire|fire/, 'campfire'],
    [/sarcoph|coffin|tomb/, 'sarcophagus'],
    [/fountain|well/, 'fountain'],
    [/pillar|column/, 'pillar'],
    [/candle/, 'candles'],
    [/bone|skull/, 'bones'],
    [/rubble|rock|debris|crack/, 'rubble'],
    [/web/, 'web'],
    [/banner|flag/, 'banner'],
    [/glowcap|mushroom|fung|root/, 'fungus'],
  ];
  for (const [re, look] of rules) if (re.test(k)) return look;
  return 'stone';
}

/** Props that give a warm light (fire). */
export function propBurns(look: PropLook): boolean {
  return look === 'brazier' || look === 'campfire' || look === 'candles';
}

/** For a gate: true when the walls are west and east (the arch spans x), else it spans z. */
export function gateAcrossX(m: DungeonMap, p: DecorProp): boolean {
  return !isFloor(m, p.c - 1, p.r) && !isFloor(m, p.c + 1, p.r);
}

/**
 * The wall cut-away: a wall cell (centre, units) is cut when it stands between the camera and the avatar: ahead of the avatar
 * toward the camera (ground direction g, unit vector from the target to the camera) by up to `ahead` units and within `side`
 * units of that line.
 */
export function wallCut(cx: number, cz: number, ax: number, az: number, g: { x: number; z: number }, ahead = 4.5, side = 2.6): boolean {
  const dx = cx - ax;
  const dz = cz - az;
  const along = dx * g.x + dz * g.z;
  if (along <= 0.2 || along > ahead) return false;
  const lat = Math.abs(dx * g.z - dz * g.x);
  return lat < side;
}

/** Low wall height for FRONT walls (a wall whose far side, seen from the camera, is floor: it would hide that floor). */
export const CRYPT_WALL_FRONT = 0.42;

/** A front wall: the block one step away from the camera (ground direction g, target to camera) on x or z is floor. */
export function frontWall(m: DungeonMap, c: number, r: number, g: { x: number; z: number }): boolean {
  const sx = Math.abs(g.x) > 0.2 ? Math.sign(g.x) : 0;
  const sz = Math.abs(g.z) > 0.2 ? Math.sign(g.z) : 0;
  const open = (x: number, y: number): boolean => isFloor(m, x, y) || isPit(m, x, y);
  return (sx !== 0 && open(c - sx, r)) || (sz !== 0 && open(c, r - sz)) || (sx !== 0 && sz !== 0 && open(c - sx, r - sz));
}

/** A wall drawn at this height or lower is a LOW wall (a cut stub or a front wall): its top gets the dark cut-away cap (RUN 3D-5 #10). */
export function lowWall(h: number): boolean {
  return h <= CRYPT_WALL_FRONT + 1e-6;
}

/** FIXLIST S-2: the four sides of a cell in the order the lip mesh uses them: north (r - 1), south (r + 1), west (c - 1), east (c + 1). */
export const SIDES: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

/**
 * FIXLIST S-2 (owner: rooms looked like a grid of holes): which sides of a LOW wall's cap get the pale stone LIP. A neighbour on that
 * side is 'floor', a drawn wall of height h, or null (solid rock, never drawn). Only the edge a step DOWN shows a lip: toward the floor
 * or toward a lower wall. Low walls side by side share one plain cap (no lip between them), so a wall run reads as ONE low wall.
 */
export function capLips(h: number, next: readonly ('floor' | number | null)[]): boolean[] {
  return next.map((n) => n === 'floor' || (typeof n === 'number' && n < h - 0.01));
}

/** CX-9: the longest stretch of full walls between two low walls of one straight run that drops low too. */
export const LOW_GAP_MAX = 2;

/**
 * FIXLIST CX-9: a run of low walls broken by one or two full-height blocks read as many separate slabs on the far side of the screen.
 * Along each straight run (x and z), a gap of at most LOW_GAP_MAX drawn full walls with a low wall on BOTH ends drops to the lower of
 * the two ends, so the run gets ONE continuous cap. Only ever lowers a wall (never hides more). `heights` = drawn wall height by
 * row-major cell index; a new map is returned. Pure.
 */
export function evenLowRuns(heights: ReadonlyMap<number, number>, cols: number, maxGap = LOW_GAP_MAX): Map<number, number> {
  const out = new Map(heights);
  for (const [k, h] of heights) {
    if (!lowWall(h)) continue;
    const c = k % cols;
    for (const [dc, dr] of [
      [1, 0],
      [0, 1],
    ] as const) {
      const gap: number[] = [];
      for (let i = 1; i <= maxGap + 1; i++) {
        const nc = c + dc * i;
        if (nc >= cols) break;
        const nk = k + (dr * cols + dc) * i;
        const nh = heights.get(nk);
        if (nh === undefined) break; // floor, rock or an undrawn wall ends the run
        if (lowWall(nh)) {
          if (gap.length > 0) for (const g of gap) out.set(g, Math.min(out.get(g) ?? nh, h, nh));
          break;
        }
        gap.push(nk);
      }
    }
  }
  return out;
}

/** True when the block north of (c, r) is not floor (a wall banner hangs there, on the wall face seen from the room). */
export function wallNorth(m: DungeonMap, c: number, r: number): boolean {
  return !isFloor(m, c, r - 1) && !isPit(m, c, r - 1);
}

/** Sampling step (units) of canSee. */
const SIGHT_STEP = 0.2;

/**
 * RUN 3D-5 #10 (slimes in the void): true when no wall block lies on the straight line between two ground points (units, cell = 1).
 * The two end cells never block; a solid prop's block (`solid`, row-major index) is low and does not block the view. The light
 * radius alone (dungeon/fog.ts litBlocks) reaches through walls, so an enemy in the next room showed in the dark.
 */
export function canSee(m: DungeonMap, ax: number, az: number, bx: number, bz: number, solid?: ReadonlySet<number>): boolean {
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.ceil(d / SIGHT_STEP);
  const ac = Math.floor(ax), ar = Math.floor(az), bc = Math.floor(bx), br = Math.floor(bz);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const c = Math.floor(ax + (bx - ax) * t);
    const r = Math.floor(az + (bz - az) * t);
    if ((c === ac && r === ar) || (c === bc && r === br)) continue;
    if (!isFloor(m, c, r) && !isPit(m, c, r) && !solid?.has(r * m.cols + c)) return false;
  }
  return true;
}

/** World px of a cell's middle. */
export function cellMid(c: Cell): { x: number; y: number } {
  return { x: (c.c + 0.5) * DUNGEON_BLOCK, y: (c.r + 0.5) * DUNGEON_BLOCK };
}

/** The nearest candidate within `reach` screen px of the tap (null = none). Candidates are already on screen. */
export function nearestOnScreen<T>(at: { x: number; y: number }, list: readonly { item: T; x: number; y: number }[], reach: number): T | null {
  let best: T | null = null;
  let bestD = reach;
  for (const o of list) {
    const d = Math.hypot(o.x - at.x, o.y - at.y);
    if (d <= bestD) {
      bestD = d;
      best = o.item;
    }
  }
  return best;
}

/** Shown position easing toward the run's position: smooth between 100 ms ticks, a jump when it is far (a new floor). */
export function easeToward(shown: { x: number; y: number }, target: { x: number; y: number }, dtS: number, snapPx = 64, rate = 14): { x: number; y: number } {
  const d = Math.hypot(target.x - shown.x, target.y - shown.y);
  if (d > snapPx) return { ...target };
  const k = Math.min(1, dtS * rate);
  return { x: shown.x + (target.x - shown.x) * k, y: shown.y + (target.y - shown.y) * k };
}
