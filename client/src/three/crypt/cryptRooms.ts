// MOBS + WORLD 22 DEC (PURE, no three.js): what KIND of place every cell of a crypt floor belongs to (from the rules' room themes), which
// floor tile it shows, what stands against its walls and what small breakable clutter lies along them. LOOK ONLY: nothing here is read by
// a rule, nothing is saved, the same map always gives the same picture.
import type { DungeonMap, MoodSceneData } from '@pixel-hotel/shared';
import { SIDES, cellHash, isPit, pillarCells, wallCells, type Cell } from './cryptLayout.ts';

export type RoomKind = 'passage' | 'camp' | 'throne' | 'ossuary' | 'chapel' | 'tomb' | 'library' | 'guard' | 'flooded' | 'cellar';
export const ROOM_KINDS: readonly RoomKind[] = ['passage', 'camp', 'throne', 'ossuary', 'chapel', 'tomb', 'library', 'guard', 'flooded', 'cellar'];

/** The rules' room theme (dungeonThemes.json) as a place; an unknown theme is a plain passage. */
const THEME_KIND: Readonly<Record<string, RoomKind>> = {
  campfire: 'camp', arena: 'throne', bone_hall: 'ossuary', crossroads: 'chapel', sarcophagus: 'tomb', library: 'library', guard_post: 'guard', crypt_garden: 'flooded', storeroom: 'cellar',
  find_hoard: 'throne', find_camp: 'camp', find_well: 'flooded', find_locked: 'guard',
};
export const roomKindOf = (theme: string | undefined): RoomKind => THEME_KIND[theme ?? ''] ?? 'passage';

export interface RoomCell {
  kind: RoomKind;
  /** Index in map.rooms, -1 in a passage. */
  room: number;
  /** The mood's water stands in this room (26 Dec, varied runs). */
  wet?: true;
}
const PASSAGE: RoomCell = { kind: 'passage', room: -1 };

/** What a mood does to a floor of a varied run (undefined = nothing, as before). */
export type Scene = MoodSceneData | undefined;

/** The place of every cell, row-major: a room's floor and the ring of wall round it (a wall shared by two rooms goes to the first). */
export function roomCells(m: DungeonMap, scene?: Scene): RoomCell[] {
  const out: RoomCell[] = Array.from({ length: m.cols * m.rows }, () => PASSAGE);
  const cells = m.rooms.map((_, i): RoomCell => {
    const kind = roomKindOf(m.roomInfo?.[i]?.theme);
    // Never the arrival room with its fire, nor the king's hall: you see dry land first.
    const wet = scene?.flood !== undefined && kind !== 'camp' && kind !== 'throne' && cellHash(i, m.n, 75 + (m.seed % 997)) % 100 < scene.flood;
    return { kind, room: i, ...(wet ? { wet: true as const } : {}) };
  });
  const paint = (i: number, grow: number): void => {
    const q = m.rooms[i]!;
    for (let r = Math.max(0, q.y - grow); r < Math.min(m.rows, q.y + q.h + grow); r++) {
      for (let c = Math.max(0, q.x - grow); c < Math.min(m.cols, q.x + q.w + grow); c++) {
        const k = r * m.cols + c;
        if (out[k] !== PASSAGE || (grow > 0 && m.blocks[k] === 'floor')) continue;
        out[k] = cells[i]!;
      }
    }
  };
  m.rooms.forEach((_, i) => paint(i, 0));
  m.rooms.forEach((_, i) => paint(i, 1));
  return out;
}

/** The floor tile families, in the order cryptTiles3d.ts draws them: [name, how many variants]. */
export const TILE_FAMILIES = [
  ['flag', 6], ['checkA', 2], ['checkB', 2], ['slab', 4], ['bones', 4], ['plank', 4], ['cobble', 3], ['brick', 3], ['moss', 4], ['royal', 3], ['carpetX', 2], ['carpetZ', 2], ['seal', 4],
] as const;
export type TileFamily = (typeof TILE_FAMILIES)[number][0];

/** The first layer of a family and how many it has. */
export function tileSpan(f: TileFamily): { at: number; n: number } {
  let at = 0;
  for (const [name, n] of TILE_FAMILIES) {
    if (name === f) return { at, n };
    at += n;
  }
  return { at: 0, n: 1 };
}
export const TILE_COUNT = TILE_FAMILIES.reduce((s, [, n]) => s + n, 0);

/** Which tile a floor cell shows, and how far it lies below the walking floor (units: worn stones, the basin of the flooded room). */
export function floorTile(m: DungeonMap, cells: readonly RoomCell[], c: number, r: number, scene?: Scene): { layer: number; sink: number } {
  if (onBridge(m, cells, c, r)) return { layer: tileSpan('plank').at + (cellHash(c, r, 71) % tileSpan('plank').n), sink: 0 };
  const t = plainTile(m, cells, c, r);
  const wet = cells[r * m.cols + c]?.wet;
  const st = scene?.tile;
  // In patches of a few blocks, not as salt and pepper: a coarse hash with a ragged edge.
  if (st && cellHash((c + (cellHash(c, r, 76) % 2)) >> 1, (r + (cellHash(c, r, 77) % 2)) >> 1, 78) % 100 < st.percent) {
    const f = tileSpan(st.family as TileFamily);
    t.layer = f.at + (cellHash(c, r, 71) % f.n);
  }
  return wet ? { layer: t.layer, sink: 0.05 } : t;
}

/** A plank way over the gap: floor outside the rooms with the gap beside it. */
export function onBridge(m: DungeonMap, cells: readonly RoomCell[], c: number, r: number): boolean {
  if (!m.pits?.length || (cells[r * m.cols + c]?.room ?? -1) >= 0) return false;
  for (let d = 1; d <= 2; d++) if (isPit(m, c - d, r) || isPit(m, c + d, r) || isPit(m, c, r - d) || isPit(m, c, r + d)) return true;
  return false;
}

function plainTile(m: DungeonMap, cells: readonly RoomCell[], c: number, r: number): { layer: number; sink: number } {
  const cell = cells[r * m.cols + c] ?? PASSAGE;
  const q = cell.room >= 0 ? m.rooms[cell.room]! : null;
  const h = cellHash(c, r, 71);
  const pick = (f: TileFamily, i = h): number => {
    const s = tileSpan(f);
    return s.at + (i % s.n);
  };
  const worn = (h >>> 5) % 5 === 0 ? 0.022 : (h >>> 5) % 5 === 1 ? 0.011 : 0;
  // The 2 x 2 middle of a room (its top-left cell), for the seal.
  const mc = q ? q.x + Math.floor(q.w / 2) - 1 : 0;
  const mr = q ? q.y + Math.floor(q.h / 2) - 1 : 0;
  const seal = q && q.w >= 5 && q.h >= 5 && c >= mc && c <= mc + 1 && r >= mr && r <= mr + 1 ? tileSpan('seal').at + (r - mr) * 2 + (c - mc) : -1;
  switch (cell.kind) {
    case 'camp':
      return { layer: pick(h % 3 === 0 ? 'moss' : 'cobble'), sink: worn };
    case 'throne': {
      if (seal >= 0) return { layer: seal, sink: 0 };
      const alongX = q!.w >= q!.h;
      const on = alongX ? r === mr || r === mr + 1 : c === mc || c === mc + 1;
      if (on) return { layer: tileSpan(alongX ? 'carpetX' : 'carpetZ').at + (alongX ? r - mr : c - mc), sink: 0 };
      return { layer: pick('royal'), sink: 0 };
    }
    case 'ossuary':
      return { layer: h % 4 === 0 ? pick('flag') : pick('bones'), sink: worn };
    case 'chapel':
      if (seal >= 0) return { layer: seal, sink: 0 };
      return { layer: pick((c + r) % 2 ? 'checkA' : 'checkB'), sink: (h >>> 5) % 9 === 0 ? 0.015 : 0 };
    case 'tomb':
      return { layer: tileSpan('slab').at + (((r - q!.y) % 2) * 2 + ((c - q!.x) % 2)), sink: 0 };
    case 'library':
      return { layer: pick('plank'), sink: 0 };
    case 'guard':
      return { layer: pick(h % 5 === 0 ? 'flag' : 'cobble'), sink: worn };
    case 'cellar':
      return { layer: pick('brick'), sink: worn };
    case 'flooded':
      return { layer: pick('moss'), sink: 0.05 };
    default:
      return { layer: pick(h % 11 === 0 ? 'moss' : 'flag'), sink: worn };
  }
}

/** The masonry of a wall face (cryptTiles3d.ts draws WALL_VARIANTS layers per kind, in this order). */
export const WALL_VARIANTS = 2;
export const wallLayer = (kind: RoomKind, c: number, r: number): number => ROOM_KINDS.indexOf(kind) * WALL_VARIANTS + (cellHash(c, r, 72) % WALL_VARIANTS);

/** What can stand against a wall face (cryptBays3d.ts builds one shape per name). */
export type BayPiece = 'buttress' | 'candles' | 'skulls' | 'lancet' | 'burial' | 'books' | 'arms' | 'casks' | 'spout' | 'roots' | 'drape';
export interface Bay {
  /** The wall cell and the side (SIDES index) of the face. */
  c: number;
  r: number;
  side: number;
  kind: RoomKind;
  piece: BayPiece | null;
}

/** The rhythm along a wall of each kind of place (null = bare stone, so the eye rests). */
const RHYTHM: Readonly<Record<RoomKind, readonly (BayPiece | null)[]>> = {
  passage: ['buttress', null, null, 'candles', null],
  camp: ['buttress', null, 'candles', null],
  throne: ['drape', 'buttress'],
  ossuary: ['skulls', 'skulls', 'buttress'],
  chapel: ['lancet', 'buttress'],
  tomb: ['burial', 'buttress', 'candles', 'buttress'],
  library: ['books', 'books', 'candles'],
  guard: ['arms', 'buttress', null],
  flooded: ['roots', 'spout', 'buttress', null],
  cellar: ['casks', 'casks', 'buttress', null],
};

/**
 * Every wall face that looks at a floor cell, with what stands there. `busy` = wall cells that already carry a torch or a banner: they stay
 * bare. A free-standing pillar has no faces.
 */
export function wallBays(m: DungeonMap, cells: readonly RoomCell[], busy: ReadonlySet<number>): Bay[] {
  const out: Bay[] = [];
  const pillars = pillarCells(m);
  for (const w of wallCells(m)) {
    const k = w.r * m.cols + w.c;
    if (pillars.has(k)) continue;
    SIDES.forEach(([dc, dr], side) => {
      const c = w.c + dc;
      const r = w.r + dr;
      if (c < 0 || r < 0 || c >= m.cols || r >= m.rows || m.blocks[r * m.cols + c] !== 'floor') return;
      const { kind, room } = cells[r * m.cols + c]!;
      const beat = RHYTHM[kind];
      const along = side < 2 ? w.c : w.r;
      const piece = busy.has(k) ? null : beat[(along + Math.max(0, room) + side) % beat.length]!;
      out.push({ c: w.c, r: w.r, side, kind, piece });
    });
  }
  return out;
}

/** The small things that break when you walk, roll or swing into them (cryptClutter3d.ts). No loot, no glow: scenery only. */
export type ClutterKind = 'pot' | 'skull' | 'books' | 'bottle' | 'stool';
export interface Clutter {
  kind: ClutterKind;
  x: number;
  z: number;
  yaw: number;
  size: number;
  cell: number;
}
export const CLUTTER_MAX = 90;
const CLUTTER_OF: Readonly<Record<RoomKind, readonly ClutterKind[]>> = {
  passage: ['pot', 'skull'], camp: ['stool', 'bottle', 'pot'], throne: ['skull', 'pot'], ossuary: ['skull', 'skull', 'pot'], chapel: ['pot', 'bottle'], tomb: ['pot', 'pot', 'skull'], library: ['books', 'books', 'bottle'], guard: ['stool', 'bottle'], flooded: ['pot'], cellar: ['bottle', 'pot', 'pot'],
};

/** Clutter along the walls: in the corner of a floor cell nearest a wall, one to three together. `skip` = cells that hold something. */
export function clutterSpots(m: DungeonMap, cells: readonly RoomCell[], skip: ReadonlySet<number>): Clutter[] {
  const out: Clutter[] = [];
  const wall = (c: number, r: number): boolean => c < 0 || r < 0 || c >= m.cols || r >= m.rows || (m.blocks[r * m.cols + c] !== 'floor' && !isPit(m, c, r));
  for (let r = 0; r < m.rows; r++) {
    for (let c = 0; c < m.cols; c++) {
      const cell = r * m.cols + c;
      if (wall(c, r) || isPit(m, c, r) || cells[cell]!.wet || skip.has(cell) || out.length >= CLUTTER_MAX) continue;
      const sx = wall(c - 1, r) ? -1 : wall(c + 1, r) ? 1 : 0;
      const sz = wall(c, r - 1) ? -1 : wall(c, r + 1) ? 1 : 0;
      if (!sx && !sz) continue;
      const { kind } = cells[cell]!;
      const h = cellHash(c, r, 73);
      const corner = sx !== 0 && sz !== 0;
      if (h % 100 >= (kind === 'passage' ? 7 : 22) + (corner ? 25 : 0)) continue;
      const kinds = CLUTTER_OF[kind];
      // A library's walls are bookcases (cryptBays3d.ts, 0.24 deep): its stacks stand before them, and they are wider.
      const shelf = kind === 'library';
      const off = shelf ? 0.06 : 0.24;
      const gap = shelf ? 0.46 : 0.32;
      const n = 1 + ((h >>> 7) % (corner && !shelf ? 3 : 2));
      for (let i = 0; i < n && out.length < CLUTTER_MAX; i++) {
        const g = cellHash(c * 7 + i, r * 5 + i, 74);
        // Beside each other along the wall, never in it (0.26 off the face).
        const slide = (i - (n - 1) / 2) * gap + ((g % 9) - 4) * 0.008;
        const x = c + 0.5 + (sx ? sx * off : slide);
        const z = r + 0.5 + (sz ? sz * off : 0) + (sx && !sz ? slide : 0) - (sx && sz ? sz * i * (shelf ? 0.44 : 0.3) : 0);
        out.push({ kind: kinds[(g >>> 3) % kinds.length]!, x, z, yaw: (g % 628) / 100, size: 0.85 + ((g >>> 5) % 4) * 0.1, cell });
      }
    }
  }
  return out;
}

/** Where a still puddle of seep water makes sense: earth and rough stone, not a laid floor and not the pool itself. */
export const PUDDLE_ROOMS: ReadonlySet<RoomKind> = new Set<RoomKind>(['passage', 'camp', 'ossuary']);

/** The cells under the flooded room's water. */
export function waterCells(m: DungeonMap, cells: readonly RoomCell[]): Cell[] {
  const out: Cell[] = [];
  const solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => d.r * m.cols + d.c));
  cells.forEach((q, k) => {
    if ((q.kind === 'flooded' || q.wet) && (m.blocks[k] === 'floor' || solid.has(k))) out.push({ c: k % m.cols, r: Math.floor(k / m.cols) });
  });
  return out;
}
