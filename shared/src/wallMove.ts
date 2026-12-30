// A room that changed size: wall pieces whose wall is gone go to the wall that took its place (24 Dec: upgradeRoom left them behind, hanging in
// the middle of the bigger room). Pure.
import { canHangOnSide } from './freePlace.ts';
import { canPlace, getFurnitureType, snapToWallSpot, wallItemRect } from './furniture.ts';
import { rectsOverlap, stairHides, wallBands, type Room } from './room.ts';
import type { FurnitureItem, FurnitureType, Point, Rect } from './types.ts';
import { runOf, sidePoint, sideSpan, spansOverlap, wallRuns, wallSpanOf, type WallSide, type WallSpan } from './wallFaces.ts';

/** `items` after `room` (its new size): a wall piece with no wall behind it moves to the nearest free spot of the same side, else the bag. */
export function rehangWalls(items: readonly FurnitureItem[], room: Room): FurnitureItem[] {
  const runs = wallRuns(room);
  const bands = wallBands(room);
  const lost: FurnitureItem[] = [];
  // What hangs on each wall, looked up once: a save may hold thousands of pieces, and the server stops a save that reads slowly.
  const hung: Record<WallSide, WallSpan[]> = { back: [], front: [], left: [], right: [] };
  const back: Rect[] = [];
  for (const i of items) {
    if (i.roomId !== room.id) continue;
    const t = getFurnitureType(i.typeId);
    if (!t.wall) continue;
    const span = wallSpanOf(room, i, t, runs);
    if (i.onItemUid === null && (!span || !runOf(runs, span) || stairHides(room, i.wallSide ?? 'back', span.from, i.z ?? 0))) lost.push(i);
    else {
      if (span) hung[span.side].push(span);
      if (!i.wallSide) back.push(wallItemRect(i, t));
    }
  }
  if (!lost.length) return [...items];
  const spots = new Map<number, Point | null>();
  const known = new Map<string, boolean>(); // whether the bare wall takes a type at a place
  const bare = (key: string, ask: () => boolean): boolean => {
    let ok = known.get(key);
    if (ok === undefined) known.set(key, (ok = ask()));
    return ok;
  };
  const full = new Set<string>(); // what found no spot finds none later from the same place: the walls only get fuller
  for (const it of lost.sort((a, b) => a.uid - b.uid)) {
    const t = getFurnitureType(it.typeId);
    const side = it.wallSide;
    const z = it.z ?? 0;
    const key = `${side}:${t.id}:${it.facing}:${it.x},${it.y},${z}`;
    const spot = full.has(key) ? null : side ? sideSpot(it, t, side) : backSpot(it, t);
    spots.set(it.uid, spot);
    if (!spot) full.add(key);
    else if (side) hung[side].push(sideSpan(side, side === 'front' ? spot.y : spot.x, side === 'front' ? spot.x : spot.y, z, t));
    else back.push(wallItemRect({ ...spot, facing: it.facing }, t));
  }
  // Its own place along the wall first, then 8 px steps to both sides.
  function backSpot(it: FurnitureItem, t: FurnitureType): Point | null {
    const xs = bands.flatMap((b) => Array.from({ length: Math.floor(b.w / 8) + 1 }, (_, k) => b.x + k * 8)).sort((a, b) => Math.abs(a - it.x) - Math.abs(b - it.x));
    for (const x of [it.x, ...xs]) {
      const p = snapToWallSpot(room, t, x, it.y, bands);
      const r = wallItemRect({ ...p, facing: it.facing }, t);
      if (!back.some((o) => rectsOverlap(r, o)) && bare(`${t.id}:${it.facing}:${p.x},${p.y}`, () => canPlace(room, [], t, p.x, p.y, it.facing))) return p;
    }
    return null;
  }
  function sideSpot(it: FurnitureItem, t: FurnitureType, side: Exclude<WallSide, 'back'>): Point | null {
    const z = it.z ?? 0;
    const [line, along] = side === 'front' ? [it.y, it.x] : [it.x, it.y];
    let best = Infinity;
    let spot: Point | null = null;
    for (const run of runs) {
      if (run.side !== side) continue;
      // Its own height along the wall first, then 8 px steps.
      const places = [along];
      for (let a = run.from + t.w / 2; a <= run.to - t.w / 2; a += 8) places.push(a);
      for (const at of places) {
        const d = Math.abs(run.line - line) + 4 * Math.abs(at - along);
        if (d >= best) continue;
        const span = sideSpan(side, run.line, at, z, t);
        if (hung[side].some((o) => spansOverlap(span, o)) || !bare(`${side}:${t.id}:${run.line},${at},${z}`, () => canHangOnSide(room, [], t, side, run.line, at, z, getFurnitureType, runs))) continue;
        best = d;
        spot = sidePoint(side, run.line, at);
      }
    }
    return spot;
  }
  const bag = new Set([...spots].filter(([, p]) => !p).map(([uid]) => uid));
  return items.map((i) => {
    if (i.roomId !== null && (bag.has(i.uid) || (i.onItemUid !== null && bag.has(i.onItemUid)))) return { ...i, roomId: null, onItemUid: null };
    const p = spots.get(i.uid);
    return p ? { ...i, ...p } : i;
  });
}
