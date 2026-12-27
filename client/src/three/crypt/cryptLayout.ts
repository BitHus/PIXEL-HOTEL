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
/** What still stands of a wall that is out of the way: one height for every low wall (27 Dec: it was 0.18 near you and 0.42 further off, a step that
 *  walked along with you), low enough to see your shoes behind it. */
export const CRYPT_WALL_LOW = 0.3;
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
 * units of that line. (27 Dec: 4.5 and 2.6 before; a full wall hides 2.8 units behind it, and a whole wall goes now, so only one really in the way.)
 */
export function wallCut(cx: number, cz: number, ax: number, az: number, g: { x: number; z: number }, ahead = 3.4, side = 1.7): boolean {
  const dx = cx - ax;
  const dz = cz - az;
  const along = dx * g.x + dz * g.z;
  if (along <= 0.2 || along > ahead) return false;
  const lat = Math.abs(dx * g.z - dz * g.x);
  return lat < side;
}

/** A front wall (its far side, seen from the camera, is floor: it would hide that floor): the block one step away from the camera (ground direction g, target to camera) on x or z is floor. */
export function frontWall(m: DungeonMap, c: number, r: number, g: { x: number; z: number }): boolean {
  const sx = Math.abs(g.x) > 0.2 ? Math.sign(g.x) : 0;
  const sz = Math.abs(g.z) > 0.2 ? Math.sign(g.z) : 0;
  const open = (x: number, y: number): boolean => isFloor(m, x, y) || isPit(m, x, y);
  return (sx !== 0 && open(c - sx, r)) || (sz !== 0 && open(c, r - sz)) || (sx !== 0 && sz !== 0 && open(c - sx, r - sz));
}

/** How far a wall hangs under its full height when it stands `up` (0..1), and with it all that hangs on it (torch, banner, niche, chain): they sink
 *  along, and the last bit deeper, so nothing of it is left on the low wall. */
export const wallDrop = (up: number): number => (1 - up) * (CRYPT_WALL_H - CRYPT_WALL_LOW);
export const hungDrop = (up: number): number => wallDrop(up) + 0.45 * (1 - up) ** 2;

/** FIXLIST S-2: the four sides of a cell in the order the lip mesh uses them: north (r - 1), south (r + 1), west (c - 1), east (c + 1). */
export const SIDES: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

/** CX-9: the longest stretch of full walls between two low walls of one straight run that drops low too. */
export const LOW_GAP_MAX = 2;

/**
 * FIXLIST CX-9: along each straight run (x and z) at most LOW_GAP_MAX drawn full walls with a low wall on BOTH ends go low too, so the run is ONE
 * low wall. Only ever lowers. `low` grows in place.
 */
export function evenLowRuns(low: Set<number>, drawn: ReadonlySet<number>, cols: number, maxGap = LOW_GAP_MAX): void {
  for (const k of [...low]) {
    const c = k % cols;
    for (const [dc, dr] of [[1, 0], [0, 1]] as const) {
      const gap: number[] = [];
      for (let i = 1; i <= maxGap + 1 && c + dc * i < cols; i++) {
        const nk = k + (dr * cols + dc) * i;
        if (!drawn.has(nk)) break; // floor, rock or an undrawn wall ends the run
        if (low.has(nk)) {
          for (const g of gap) low.add(g);
          break;
        }
        gap.push(nk);
      }
    }
  }
}

/** Closes the gaps in what is low (evenLowRuns), and leaves no block standing alone between low ones (also the mine's rock, mineLayout.ts lowRocks). */
export function joinLow(low: Set<number>, drawn: ReadonlySet<number>, cols: number): void {
  evenLowRuns(low, drawn, cols);
  // The corner between two low walls, or the last block of one: never a lone tower.
  for (const k of drawn) {
    if (low.has(k)) continue;
    const next = [k - cols, k + cols, k - 1, k + 1].filter((n) => drawn.has(n));
    if (next.length > 0 && next.every((n) => low.has(n))) low.add(k);
  }
}

/**
 * Which drawn walls are out of the way now (27 Dec, owner: walls came up half): every front wall, every wall between the camera and the avatar
 * (wallCut), and then WHOLE walls: when one block of a straight wall face goes, the face goes with it from corner to corner, and no block is left
 * standing alone between low ones.
 */
export function lowWalls(m: DungeonMap, drawn: ReadonlySet<number>, avatar: { x: number; z: number }, g: { x: number; z: number }): Set<number> {
  const cols = m.cols;
  const low = new Set<number>();
  const cut: number[] = [];
  for (const k of drawn) {
    const c = k % cols;
    const r = (k - c) / cols;
    if (frontWall(m, c, r, g)) low.add(k);
    else if (wallCut(c + 0.5, r + 0.5, avatar.x, avatar.z, g)) cut.push(k);
  }
  const front = new Set(low);
  const open = (c: number, r: number): boolean => isFloor(m, c, r) || isPit(m, c, r);
  const sx = Math.sign(g.x);
  const sz = Math.sign(g.z);
  for (const k of cut) {
    low.add(k);
    const c = k % cols;
    const r = (k - c) / cols;
    // The two faces you can see: toward the camera on z (the wall runs along x) and on x (it runs along z).
    for (const [fc, fr, dc, dr] of [[0, sz, 1, 0], [sx, 0, 0, 1]] as const) {
      if ((fc === 0 && fr === 0) || !open(c + fc, r + fr)) continue;
      for (const way of [1, -1]) {
        for (let i = way; ; i += way) {
          const nc = c + dc * i;
          const nr = r + dr * i;
          const nk = nr * cols + nc;
          if (nc < 0 || nc >= cols || !drawn.has(nk) || front.has(nk) || !open(nc + fc, nr + fr)) break;
          low.add(nk);
        }
      }
    }
  }
  joinLow(low, drawn, cols);
  return low;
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
