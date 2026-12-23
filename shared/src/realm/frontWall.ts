// T15D-5 THE TAVERN FRONT IS SOLID: the tavern front on a land (gen 1 and the plate; gen 2 and 4 have none) is a picture over its protected plot,
// and its columns were open ground: the stick walked the avatar in, onto what looked like the roof, and a tap on the door walked behind
// the house. frontWallCells lists the cells the walk treats as solid there (the trunk hook of walk.ts, setRealmTrunks): every footprint
// column from its lowest ground to REALM_FRONT_WALL_UP above its highest, EXCEPT the lit door cell (the footprint's front row at the
// doorstep column), which stays walkable: walking into it is how the door back to the tavern fires. Pure; nothing stored.
import { realmKey } from './state.ts';
import { islandGen, topSolid, type RealmGrid } from './grid.ts';
import { tavernPlot } from './plots.ts';

/** How many cells above the highest ground under the footprint stay solid (2 = the body, +2 = no hop or drop in from a stack). */
export const REALM_FRONT_WALL_UP = 4;

/** The lit door cell of the tavern front (column x, z): the footprint's row facing the doorstep, at the doorstep's column. Null on gen 2 and 4 (no tavern front). */
export function frontDoorColumn(g: Pick<RealmGrid, 'gen' | 'seed' | 'size'>): { x: number; z: number } | null {
  if (islandGen(g.gen)) return null;
  const p = tavernPlot(g);
  const north = p.tavern.z0 >= p.door.z;
  return { x: p.door.x, z: north ? p.tavern.z0 : p.tavern.z0 + p.tavern.d - 1 };
}

/** The cells ("x,y,z") the walk treats as solid inside the tavern front's footprint (empty on gen 2 and 4). */
export function frontWallCells(g: RealmGrid): Set<string> {
  const out = new Set<string>();
  const door = frontDoorColumn(g);
  if (!door) return out;
  const t = tavernPlot(g).tavern;
  let lo = Infinity;
  let hi = -Infinity;
  for (let z = t.z0; z < t.z0 + t.d; z++)
    for (let x = t.x0; x < t.x0 + t.w; x++) {
      const y = topSolid(g, x, z) + 1;
      if (y < 1) continue;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  if (!Number.isFinite(lo)) return out;
  for (let z = t.z0; z < t.z0 + t.d; z++)
    for (let x = t.x0; x < t.x0 + t.w; x++) {
      if (x === door.x && z === door.z) continue;
      for (let y = lo; y <= hi + REALM_FRONT_WALL_UP; y++) out.add(realmKey({ x, y, z }));
    }
  return out;
}

/** The walk's solid extras of a land: the tree trunks plus the tavern front's walls (both go through setRealmTrunks). */
export function withFrontWall(trunks: ReadonlySet<string>, g: RealmGrid): Set<string> {
  const out = new Set(trunks);
  for (const c of frontWallCells(g)) out.add(c);
  return out;
}
