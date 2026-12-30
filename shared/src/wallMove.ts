// A room that changed size: wall pieces whose wall is gone go to the wall that took its place (24 Dec: upgradeRoom left them behind, hanging in
// the middle of the bigger room). Pure.
import { WALL_BAND } from './config.ts';
import { canHangOnSide } from './freePlace.ts';
import { canPlace, getFurnitureType, snapToWallSpot } from './furniture.ts';
import { stairHides, wallBands, type Room } from './room.ts';
import type { FurnitureItem, FurnitureType, Point } from './types.ts';
import { runOf, sidePoint, sideSpan, wallRuns, wallSpanOf, type WallRun, type WallSide, type WallSpan } from './wallFaces.ts';

/** What is taken on the walls: per wall line a bit for every half px, so a place is looked up at once however many pieces hang there (a made-up save may
 *  hang thousands through one another, and the server stops a save that reads slowly). */
function wallMap(room: Room, runs: readonly WallRun[]): { taken: (s: WallSpan) => boolean; take: (s: WallSpan) => void } {
  const cols = Math.max(room.w, room.h) * 2;
  const words = Math.ceil((WALL_BAND * 2) / 32);
  const key = (r: { side: WallSide; line: number }): string => `${r.side}:${r.line}`;
  const maps = new Map(runs.map((r) => [key(r), new Uint32Array(cols * words)]));
  const over = (s: WallSpan, set: boolean): boolean => {
    const map = maps.get(key(s));
    if (!map) return false;
    const from = Math.max(0, Math.floor(s.from * 2));
    const to = Math.min(cols, Math.ceil(s.to * 2));
    for (let w = 0; w < words; w++) {
      const bit = (z: number): number => Math.min(32, Math.max(0, z - 32 * w));
      const [lo, hi] = [bit(Math.floor(s.z0 * 2)), bit(Math.ceil(s.z1 * 2))];
      if (hi <= lo) continue;
      const mask = (2 ** hi - 2 ** lo) >>> 0;
      for (let c = from; c < to; c++) {
        if (set) map[c * words + w]! |= mask;
        else if (map[c * words + w]! & mask) return true;
      }
    }
    return false;
  };
  return { taken: (s) => over(s, false), take: (s) => void over(s, true) };
}

/**
 * `items` after `room` (its new size): a wall piece with no wall behind it moves to the nearest free spot of the same side, else the bag.
 * `strict` (a room upgrade): so does one on a side or front wall that now hangs where the rules let nothing hang, as before a window the bigger room got.
 */
export function rehangWalls(items: readonly FurnitureItem[], room: Room, strict = false): FurnitureItem[] {
  const runs = wallRuns(room);
  const bands = wallBands(room);
  const { taken, take } = wallMap(room, runs);
  const lost: FurnitureItem[] = [];
  for (const i of items) {
    if (i.roomId !== room.id) continue;
    const t = getFurnitureType(i.typeId);
    if (!t.wall) continue;
    const span = wallSpanOf(room, i, t, runs);
    const wrong = (): boolean => strict && !!i.wallSide && !canHangOnSide(room, [], t, i.wallSide, span!.line, (span!.from + span!.to) / 2, i.z ?? 0, getFurnitureType, runs);
    if (i.onItemUid === null && (!span || !runOf(runs, span) || stairHides(room, i.wallSide ?? 'back', span.from, i.z ?? 0) || wrong())) lost.push(i);
    else if (span) take(span);
  }
  if (!lost.length) return [...items];
  const spots = new Map<number, Point | null>();
  const known = new Map<string, boolean>(); // whether the bare wall takes a type at a place
  const bare = (key: string, ask: () => boolean): boolean => {
    let ok = known.get(key);
    if (ok === undefined) known.set(key, (ok = ask()));
    return ok;
  };
  const full = new Set<string>(); // no 8 px step had room for this type at this height: none has later, the walls only get fuller
  for (const it of lost.sort((a, b) => a.uid - b.uid)) {
    const t = getFurnitureType(it.typeId);
    const spot = it.wallSide ? sideSpot(it, t, it.wallSide) : backSpot(it, t);
    spots.set(it.uid, spot);
    if (spot) take(wallSpanOf(room, { ...it, ...spot }, t, runs)!);
  }
  // Its own place along the wall first, then the nearest 8 px step.
  function backSpot(it: FurnitureItem, t: FurnitureType): Point | null {
    const free = (x: number): Point | null => {
      const p = snapToWallSpot(room, t, x, it.y, bands);
      const span = wallSpanOf(room, p, t, runs);
      if (!span || stairHides(room, 'back', span.from, 0) || taken(span)) return null;
      return bare(`${t.id}:${it.facing}:${p.x},${p.y}`, () => canPlace(room, [], t, p.x, p.y, it.facing)) ? p : null;
    };
    const own = free(it.x);
    const key = `back:${t.id}:${it.facing}:${snapToWallSpot(room, t, bands[0]?.x ?? 0, it.y, bands).y}:${bands.length > 1 ? it.y : ''}`;
    if (own || full.has(key)) return own;
    let best = Infinity;
    let spot: Point | null = null;
    for (const b of bands) {
      for (let x = b.x; x <= b.x + b.w; x += 8) {
        const d = Math.abs(x - it.x);
        const p = d < best ? free(x) : null;
        if (p) [best, spot] = [d, p];
      }
    }
    if (!spot) full.add(key);
    return spot;
  }
  function sideSpot(it: FurnitureItem, t: FurnitureType, side: Exclude<WallSide, 'back'>): Point | null {
    const z = it.z ?? 0;
    const [line, along] = side === 'front' ? [it.y, it.x] : [it.x, it.y];
    const key = `${side}:${t.id}:${z}`;
    let best = Infinity;
    let spot: Point | null = null;
    for (const run of runs) {
      if (run.side !== side) continue;
      const look = (at: number): void => {
        const d = Math.abs(run.line - line) + 4 * Math.abs(at - along);
        if (d >= best) return;
        const span = sideSpan(side, run.line, at, z, t);
        if (!runOf(runs, span) || taken(span) || !bare(`${side}:${t.id}:${run.line},${at},${z}`, () => canHangOnSide(room, [], t, side, run.line, at, z, getFurnitureType, runs))) return;
        best = d;
        spot = sidePoint(side, run.line, at);
      };
      look(along);
      if (!full.has(key)) for (let a = run.from + t.w / 2; a <= run.to - t.w / 2; a += 8) look(a);
    }
    if (!spot) full.add(key);
    return spot;
  }
  const bag = new Set([...spots].filter(([, p]) => !p).map(([uid]) => uid));
  return items.map((i) => {
    if (i.roomId !== null && (bag.has(i.uid) || (i.onItemUid !== null && bag.has(i.onItemUid)))) return { ...i, roomId: null, onItemUid: null };
    const p = spots.get(i.uid);
    return p ? { ...i, ...p } : i;
  });
}
