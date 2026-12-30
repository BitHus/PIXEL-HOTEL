// THE BIG STAIR FOR EVERY CELLAR (SAVE 93, 30 Dec): a cellar bought before SAVE 92 kept its red arch door, because the stair (3 x 7 cells), the two pillars
// and the mushroom bed along the front stand where a player may have put things. Here it gets the same vault as a new one (Room.planV 4), and what is in
// the way moves out of it. Nothing is lost: a piece goes to the nearest free spot, only without any to the bag; a cask stays full wherever it goes.
// What could be walked to from the old door can be walked to from the foot of the stair: a piece that would shut the way off moves aside too. Pure.
import { BUILD_CELL, CELLAR_LOAM_CELLS, CELLAR_LOAM_FRONT, PLACE_FREE_GAP } from './config.ts';
import { settleOrphans } from './cellarRooms.ts';
import { doorPoint, footprintRect, footprintSize, freeCentre, FURNITURE_TYPES, getFurnitureType, staffSpotRects } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { clearLayers } from './innDoorClear.ts';
import { innDoorSpotRects } from './innDoors.ts';
import { buildNavGrid, reachableCells } from './nav.ts';
import { walkBlockers } from './navHeights.ts';
import { blockRects, doorZoneRect, rectInsideFloor, rectsOverlap, roomAtLevel, vaultBlockers, type Room } from './room.ts';
import { softFoot } from './placeFreeRule.ts';
import type { FurnitureItem, Point, Rect } from './types.ts';
import { rehangWalls } from './wallMove.ts';

const U = BUILD_CELL;

/** A cellar that still has the old look. One with a floor plan of its own keeps it: the vault is one fixed shape. */
export const hasOldCellarLook = (r: Room): boolean => r.kind === 'cellar' && r.planV !== 4 && !r.plan?.rows;

/** Migration 92 -> 93. */
export function raiseVaults(state: GameState): GameState {
  const cellars = state.rooms.filter((r) => hasOldCellarLook(r) || (r.kind === 'cellar' && r.planV === 4));
  if (!cellars.length) return state;
  // A piece this build does not know waits aside: the repair after the migrations decides about it (it must never stop a save from loading).
  const known = new Set(FURNITURE_TYPES.map((t) => t.id));
  let next: GameState = { ...state, items: state.items.filter((i) => known.has(i.typeId)) };
  for (const r of cellars) next = r.planV === 4 ? { ...next, items: rehangWalls(next.items, r) } : raiseOne(next, r); // SAVE 92 let you hang things behind the stair
  const after = new Map(next.items.map((i) => [i.uid, i]));
  return { ...next, items: state.items.map((i) => after.get(i.uid) ?? i) };
}

/** The mushrooms move from cell i of the old bed to cell i of the new one. */
function movedPlants(old: Room): { plants: Room['plants']; moved: string[] } {
  const from = CELLAR_LOAM_CELLS[old.level - 1] ?? [];
  const to = CELLAR_LOAM_FRONT[old.level - 1] ?? [];
  const bed = new Map(from.map(([c, r], i) => [`${c},${r}`, `${to[i]![0]},${to[i]![1]}`]));
  const plants: Room['plants'] = {};
  const moved: string[] = [];
  const entries = Object.entries(old.plants ?? {});
  for (const [k, p] of entries) if (!bed.has(k)) plants[k] = p;
  for (const [k, p] of entries) {
    const at = bed.get(k);
    if (!at) continue;
    const free = !(at in plants) && !(at in (old.blocks ?? {}));
    plants[free ? at : k] = p; // a taken cell cannot happen; then its seed comes back below
    if (free) moved.push(at);
  }
  return { plants, moved };
}

function raiseOne(state: GameState, old: Room): GameState {
  const { plants, moved } = movedPlants(old);
  const room = roomAtLevel({ ...old, planV: 4, plants }, old.level);
  const stands = tidyFloor(state.items, old, room, moved);
  let next: GameState = { ...state, items: rehangWalls(stands.items, room), rooms: state.rooms.map((r) => (r.id !== room.id ? r : { ...room, ...(room.drops ? { drops: room.drops.map((d) => stands.dry(d)) } : {}) })) };
  // Only a plant or block that is not on the bed can still be under the stair: back to the bag, by the ledger.
  next = clearLayers(next, next.rooms.find((r) => r.id === room.id)!, [...vaultBlockers(room), ...innDoorSpotRects(room)], state.tavern.updatedAt).state;
  return settleOrphans(next);
}

interface Piece {
  item: FurnitureItem;
  w: number;
  d: number;
  /** Its first cell; null = it waits for a spot. */
  at: [number, number] | null;
  cask: boolean;
  touchable: boolean;
}

/** The floor pieces of `old` as they stand in `room`, and where a thing that lies under the stair lies now. */
function tidyFloor(all: readonly FurnitureItem[], old: Room, room: Room, bed: readonly string[]): { items: FurnitureItem[]; dry: <T extends { x: number; y: number }>(d: T) => T } {
  const cols = Math.ceil(room.w / U);
  const rows = Math.ceil(room.h / U);
  const n = cols * rows;
  const cellsOf = (r: Rect): number[] => {
    const out: number[] = [];
    for (let y = Math.max(0, Math.floor(r.y / U)); y < Math.min(rows, Math.ceil((r.y + r.h) / U)); y++) for (let x = Math.max(0, Math.floor(r.x / U)); x < Math.min(cols, Math.ceil((r.x + r.w) / U)); x++) out.push(y * cols + x);
    return out;
  };
  const mark = (rects: readonly Rect[]): boolean[] => {
    const on = new Array<boolean>(n).fill(false);
    for (const r of rects) for (const i of cellsOf(r)) on[i] = true;
    return on;
  };
  const vault = vaultBlockers(room);
  const spots = innDoorSpotRects(room);
  const door = spots.flatMap(cellsOf);
  const landing = spots.map((s) => ({ x: s.x, y: s.y + s.h, w: s.w, h: U })); // the floor you step onto from the stair
  const wall = mark([...vault, ...blockRects(room)]); // nobody walks or stands there
  const must = mark([...vault, ...spots, ...landing, ...bed.map((k) => { const [c, r] = k.split(',').map(Number) as [number, number]; return { x: c * U, y: r * U, w: U, h: U }; })]);
  const shut = mark([doorZoneRect(room)]).map((v, i) => v || must[i]! || wall[i]!); // no piece goes there

  const near = (x: number, y: number) => (a: number, b: number): number => {
    const d = (i: number): number => (((i % cols) + 0.5) * U - x) ** 2 + ((Math.floor(i / cols) + 0.5) * U - y) ** 2;
    return d(a) - d(b);
  };
  const every = Array.from({ length: n }, (_, i) => i);

  // What could be walked to before.
  const was = buildNavGrid(old, walkBlockers(old, all));
  const wasOpen = new Array<boolean>(n).fill(false);
  for (const start of innDoorSpotRects(old).flatMap((s) => [s.x, s.x + s.w - U].map((x) => Math.floor(s.y / U) * was.cols + Math.floor(x / U)))) {
    if (was.blocked[start] !== false || was.cols !== cols) continue;
    reachableCells(was, start).forEach((v, i) => { if (v && i < n) wasOpen[i] = true; });
  }
  const around = (cells: readonly number[]): number[] => cells.flatMap((i) => [i % cols ? i - 1 : -1, i % cols < cols - 1 ? i + 1 : -1, i - cols, i + cols]).filter((i) => i >= 0 && i < n);

  const own = all.filter((i) => i.roomId === room.id && i.onItemUid === null && !getFurnitureType(i.typeId).wall);
  const pieces: Piece[] = [];
  const rugs: FurnitureItem[] = [];
  const small: FurnitureItem[] = [];
  const occ = new Array<number>(n).fill(0);
  const solid = Array.from({ length: n }, () => new Set<Piece>());
  for (const item of own) {
    const t = getFurnitureType(item.typeId);
    if (t.placeFree) small.push(item);
    else if (!t.blocks) rugs.push(item);
    else {
      const r = footprintRect(item, t);
      pieces.push({ item, w: Math.ceil((r.x + r.w) / U) - Math.floor(r.x / U), d: Math.ceil((r.y + r.h) / U) - Math.floor(r.y / U), at: [Math.floor(r.x / U), Math.floor(r.y / U)], cask: t.casks === true, touchable: around(cellsOf(r)).some((i) => wasOpen[i]) });
    }
  }
  const under = (p: Piece, at = p.at!): number[] => {
    const out: number[] = [];
    for (let y = 0; y < p.d; y++) for (let x = 0; x < p.w; x++) if (at[0] + x >= 0 && at[0] + x < cols && at[1] + y >= 0 && at[1] + y < rows) out.push((at[1] + y) * cols + at[0] + x);
    return out;
  };
  const stand = (p: Piece, at: [number, number]): void => {
    p.at = at;
    for (const i of under(p)) { occ[i]!++; solid[i]!.add(p); }
  };
  const waiting = new Set<Piece>();
  const given = new Set<number | Piece>(); // what already got its way (once, or this could go on for ever)
  const lift = (p: Piece): void => {
    if (!p.at) return;
    for (const i of under(p)) { occ[i]!--; solid[i]!.delete(p); }
    p.at = null;
    const size = footprintSize(getFurnitureType(p.item.typeId), p.item.facing); // (one from before the grid may have lain over more cells)
    [p.w, p.d] = [Math.round(size.w / U), Math.round(size.d / U)];
    waiting.add(p);
    given.delete(p);
  };
  for (const p of pieces) stand(p, p.at!);

  const keep = new Array<boolean>(n).fill(false); // ways that had to be opened stay open
  const reachNow = (closed: ReadonlySet<number> = new Set(), open: (i: number) => boolean = (i) => occ[i] === 0): boolean[] => {
    const seen = new Array<boolean>(n).fill(false);
    const queue = door.filter((i) => !wall[i]);
    for (const i of queue) seen[i] = true;
    for (let k = 0; k < queue.length; k++) for (const i of around([queue[k]!])) if (!seen[i] && !wall[i] && !closed.has(i) && open(i)) { seen[i] = true; queue.push(i); }
    return seen;
  };
  const home = new Map(pieces.map((p) => [p, p.at!] as const));
  /** The nearest spot to where it stood that can be walked to and shuts nothing off. `open` = the cells that count as free. */
  const spotFor = (p: Piece, open: (i: number) => boolean): [number, number] | null => {
    const from = home.get(p)!;
    const before = reachNow(undefined, open);
    const list: { at: [number, number]; d: number }[] = [];
    for (let r = 0; r + p.d <= rows; r++) for (let c = 0; c + p.w <= cols; c++) list.push({ at: [c, r], d: (c - from[0]) ** 2 + (r - from[1]) ** 2 });
    for (const { at } of list.sort((a, b) => a.d - b.d)) {
      const cells = under(p, at);
      if (cells.some((i) => shut[i] || keep[i] || !open(i))) continue;
      const mine = new Set(cells);
      const after = reachNow(mine, open);
      if (around(cells).some((i) => after[i]) && before.every((v, i) => !v || after[i] || mine.has(i))) return at;
    }
    return null;
  };
  /** Everything that waits gets a spot: casks first, then the biggest. A cask may take the place of plain pieces: those move on. What finds none now waits on:
   *  a way that opens later may make room (what still waits at the end goes to the bag). */
  const settle = (): void => {
    const full = new Set<string>(); // the sizes that find no spot any more
    const none: Piece[] = [];
    while (waiting.size) {
      const queue = [...waiting].sort((a, b) => Number(b.cask) - Number(a.cask) || b.w * b.d - a.w * a.d || a.item.uid - b.item.uid);
      waiting.clear();
      for (const p of queue) {
        const size = `${p.w}x${p.d}`;
        let at = full.has(size) ? null : spotFor(p, (i) => occ[i] === 0);
        if (!at) full.add(size);
        if (!at && p.cask && !full.has(`cask ${size}`)) {
          at = spotFor(p, (i) => ![...solid[i]!].some((o) => o.cask));
          if (at) for (const o of new Set(under(p, at).flatMap((i) => [...solid[i]!]))) lift(o);
          else full.add(`cask ${size}`);
        }
        if (at) stand(p, at);
        else none.push(p);
      }
    }
    for (const p of none) waiting.add(p);
  };
  for (const p of pieces) if (under(p).some((i) => must[i])) lift(p);
  settle();

  // The ways: every cell and piece that could be reached is reached again, and so is the middle of the room (canPlace asks for that).
  const mouth = doorPoint(room);
  const front = Math.floor(mouth.y / U) * cols + Math.floor(mouth.x / U);
  const toMiddle = every.slice().sort(near(room.w / 2, room.h / 2));
  for (let round = 0; round < n; round++) {
    const reach = reachNow();
    const middle = toMiddle.find((i) => !wall[i] && occ[i] === 0); // furniture.ts doorReachesMiddle
    const cells = new Map<number, number | Piece>();
    for (let i = 0; i < n; i++) if (!reach[i] && !wall[i] && occ[i] === 0 && (wasOpen[i] || i === front || i === middle) && !given.has(i)) cells.set(i, i);
    for (const p of pieces) if (p.at && !given.has(p) && (p.touchable || p.at !== home.get(p)) && !around(under(p)).some((i) => reach[i])) for (const i of under(p)) cells.set(i, p);
    if (!cells.size) break; // (settle has just run: what waits has no spot)
    // The way there through the fewest pieces.
    const cost = new Array<number>(n).fill(Infinity);
    const back = new Array<number>(n).fill(-1);
    const todo = new Set<number>();
    for (let i = 0; i < n; i++) if (reach[i]) { cost[i] = 0; todo.add(i); }
    let goal = -1;
    while (todo.size) {
      const i = [...todo].reduce((a, b) => (cost[b]! < cost[a]! ? b : a));
      todo.delete(i);
      if (cells.has(i)) { goal = i; break; }
      for (const j of around([i])) {
        if (wall[j]) continue;
        const c = cost[i]! + 0.01 + (cells.has(j) ? 0 : [...solid[j]!].reduce((s, o) => s + (o.cask ? 4 : o.w * o.d), 0));
        if (c < cost[j]!) { cost[j] = c; back[j] = i; todo.add(j); }
      }
    }
    if (goal < 0) break; // walled off by what does not move
    const what = cells.get(goal)!;
    given.add(what);
    for (let i = typeof what === 'number' ? goal : back[goal]!; i >= 0 && !reach[i]; i = back[i]!) {
      keep[i] = true;
      for (const p of [...solid[i]!]) if (p !== what) lift(p);
    }
    settle();
  }

  // What moves is noted here and done in one go at the end: a cellar may hold thousands of small things, and the server stops a save that reads slowly.
  const moves = new Map<number, { dx: number; dy: number } | null>(); // null = to the bag
  const move = (it: FurnitureItem, x: number, y: number): void => { moves.set(it.uid, { dx: x - it.x, dy: y - it.y }); };
  for (const p of pieces) {
    if (!p.at) moves.set(p.item.uid, null);
    else if (p.at !== home.get(p)) move(p.item, p.at[0] * U + (p.w * U) / 2, (p.at[1] + p.d) * U);
  }
  /** All things after the moves so far; what stands on a piece goes along with it. */
  const moved = (): FurnitureItem[] => all.map((i) => {
    const m = moves.get(i.roomId !== null && i.onItemUid !== null ? i.onItemUid : i.uid);
    return m === undefined ? i : m === null ? { ...i, roomId: null, onItemUid: null } : { ...i, x: i.x + m.dx, y: i.y + m.dy };
  });
  /** The cell nearest to a point for which `ok` holds (the first of equals), or -1. */
  const nearest = (x: number, y: number, ok: (i: number) => boolean): number => {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const d = (((i % cols) + 0.5) * U - x) ** 2 + ((Math.floor(i / cols) + 0.5) * U - y) ** 2;
      if (d < bestD && ok(i)) { best = i; bestD = d; }
    }
    return best;
  };

  // Rugs: off the stair and the bed, on bare floor when there is some.
  const laid = new Array<number>(n).fill(0);
  const off: { r: FurnitureItem; fp: Rect }[] = [];
  for (const r of rugs) {
    const fp = footprintRect(r);
    const cells = cellsOf(fp);
    if (cells.some((i) => must[i])) off.push({ r, fp });
    else for (const i of cells) laid[i]!++;
  }
  const noBare = new Set<string>(); // the sizes that find no bare floor any more: it only gets fuller
  const onRugs = new Map<string, number>();
  for (const { r, fp } of off) {
    const [w, d] = [Math.round(fp.w / U), Math.round(fp.h / U)];
    const fits = (bare: boolean) => (i: number): boolean => {
      if (shut[i] || (i % cols) + w > cols || Math.floor(i / cols) + d > rows) return false;
      for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) { const k = i + y * cols + x; if (shut[k] || (bare && (laid[k]! > 0 || occ[k]! > 0))) return false; }
      return true;
    };
    const size = `${w}x${d}`;
    const [x, y] = [fp.x + U / 2, fp.y + U / 2];
    let to = noBare.has(size) ? -1 : nearest(x, y, fits(true));
    if (to < 0) {
      noBare.add(size);
      const key = `${size}:${x},${y}`;
      to = onRugs.get(key) ?? nearest(x, y, fits(false));
      onRugs.set(key, to);
    }
    if (to < 0) { moves.set(r.uid, null); continue; }
    for (let v = 0; v < d; v++) for (let u = 0; u < w; u++) laid[to + v * cols + u]!++;
    move(r, (to % cols) * U + fp.w / 2, Math.floor(to / cols) * U + fp.h);
  }

  // Small things on the floor: their middle never inside the house or a piece. Every free cell has nine places, a gap apart (the rules of canStandFree: a
  // place is well inside its cell, so only another small thing can be in the way). A taken place is crossed off, so nobody looks through all things again.
  const G = PLACE_FREE_GAP;
  const PLACES = [[0, 0], [-G, -G], [G, -G], [-G, G], [G, G], [0, -G], [-G, 0], [G, 0], [0, G]] as const;
  const staff = staffSpotRects(moved(), room.id);
  const left = every.map((i) => (shut[i] || occ[i]! > 0 ? [] : PLACES.map(([x, y]) => ({ x: ((i % cols) + 0.5) * U + x, y: (Math.floor(i / cols) + 0.5) * U + y })).filter((p) => rectInsideFloor(room, softFoot(p)) && !staff.some((r) => rectsOverlap(softFoot(p), r)))));
  const take = (c: Point): void => {
    for (const i of cellsOf({ x: c.x - G, y: c.y - G, w: 2 * G, h: 2 * G })) if (left[i]!.length) left[i] = left[i]!.filter((p) => Math.hypot(p.x - c.x, p.y - c.y) >= G);
  };
  // The whole foot: off the stair, the pillars, the doorway, the door and where staff stand.
  const noFoot = [...vault, ...spots, doorZoneRect(room), ...staff];
  const homeless: { s: FurnitureItem; c: Point }[] = [];
  for (const s of small) {
    const c = freeCentre(s, getFurnitureType(s.typeId));
    const i = Math.floor(c.y / U) * cols + Math.floor(c.x / U);
    const foot = softFoot(c);
    if (must[i] || occ[i]! > 0 || !rectInsideFloor(room, foot) || noFoot.some((r) => rectsOverlap(foot, r))) homeless.push({ s, c });
    else take(c);
  }
  let spare = homeless.length > 0;
  for (const { s, c } of homeless) {
    const i = spare ? nearest(c.x, c.y, (k) => left[k]!.length > 0) : -1;
    if (i < 0) { spare = false; moves.set(s.uid, null); continue; }
    const to = left[i]![0]!;
    take(to);
    move(s, to.x, to.y + footprintSize(getFurnitureType(s.typeId), s.facing).d / 2);
  }

  const reach = reachNow();
  const dry = <T extends { x: number; y: number }>(d: T): T => {
    if (!d || !vault.some((v) => rectsOverlap({ x: d.x - 1, y: d.y - 1, w: 2, h: 2 }, v))) return d;
    const best = nearest(d.x, d.y, (i) => reach[i]! && !door.includes(i));
    const to = best < 0 ? door[0]! : best;
    return { ...d, x: ((to % cols) + 0.5) * U, y: (Math.floor(to / cols) + 0.5) * U };
  };
  return { items: moved(), dry };
}
