// NO LITTLE HOUSES ON YOUR LAND (owner 23 Dec 2026) and NO MINE OR CRYPT ON IT (owner 30 Dec 2026): their doors stand in the park's wood
// (woodsLayout.ts WOODS_WAYS). What is left here is the garden gate back to the tavern and its low fence. The old openings never changed a
// block and were never saved, so their nine columns (plots.ts shaft) are plain land again. Pure and computed from the grid: nothing stored.
import { topSolid, type RealmCell, type RealmGrid } from './grid.ts';
import { GATE_REACH, tavernPlot } from './plots.ts';
import { realmKey } from './state.ts';

/** How many cells above the garden fence's ground stay solid for the walk: the body (2) and no hop or drop onto it (+2). */
export const REALM_ENTRANCE_UP = 4;

const stand = (g: RealmGrid, x: number, z: number): number => topSolid(g, x, z) + 1;

/** The gate back to the tavern (gen 1 and the plate; gen 2 has none): the front row of the tavern plot at the doorstep's column. */
export function gardenGateColumn(g: Pick<RealmGrid, 'gen' | 'seed' | 'size'>): { x: number; z: number } | null {
  if (g.gen === 2 || g.gen === 4) return null; // a wild world has no tavern to go back to by a gate
  const p = tavernPlot(g);
  const north = p.tavern.z0 >= p.door.z;
  return { x: p.door.x, z: north ? p.tavern.z0 : p.tavern.z0 + p.tavern.d - 1 };
}

/** The low fence beside the gate: two columns to each side, at their own ground (a column more than one step off the gate has none). */
export function gardenFence(g: RealmGrid): RealmCell[] {
  const gate = gardenGateColumn(g);
  if (!gate) return [];
  const y0 = stand(g, gate.x, gate.z);
  return [-GATE_REACH, -1, 1, GATE_REACH].map((k) => ({ x: gate.x + k, y: stand(g, gate.x + k, gate.z), z: gate.z })).filter((c) => c.y >= 1 && Math.abs(c.y - y0) <= 1);
}

/** The walk's solid extras of a land: the tree trunks and the garden fence. */
export function withEntrances(trunks: ReadonlySet<string>, g: RealmGrid): Set<string> {
  const out = new Set(trunks);
  for (const c of gardenFence(g)) for (let y = c.y; y < c.y + REALM_ENTRANCE_UP; y++) out.add(realmKey({ x: c.x, y, z: c.z }));
  return out;
}
