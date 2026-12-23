// NO LITTLE HOUSES ON YOUR LAND (owner 23 Dec 2026): the way down on the land is two openings IN THE GROUND of the shaft plot (3 x 3 columns),
// side by side and entered from the same face: the open mine mouth (local left) and the stone steps of the crypt (local right). Seen from
// that face the plot is: the front row = the stand cells (left = mine, right = crypt, the middle one between them is neither), the two
// rows behind it = the openings, solid for the walk so nobody stands on the air of a hole. Pure and computed from the grid: nothing stored.
// The plot keeps its protection (plots.ts). Gen 2 land has none: a build over the openings wins, they are gone until the blocks are gone.
import { groundAt } from './terrain.ts';
import { topSolid, type RealmCell, type RealmGrid } from './grid.ts';
import { GATE_REACH, inPlot, tavernPlot, type RealmPlot } from './plots.ts';
import { realmKey } from './state.ts';

/** How many cells above an opening's ground (or a garden fence) stay solid for the walk: the body (2) and no hop or drop onto it (+2). */
export const REALM_ENTRANCE_UP = 4;

/** The side the openings are entered from, as an outward step in columns (south = +z). */
export interface EntranceFace {
  dx: number;
  dz: number;
}

/** South first: the start camera (from the south-east) looks right into both openings. */
const FACES: readonly EntranceFace[] = [
  { dx: 0, dz: 1 },
  { dx: 1, dz: 0 },
  { dx: -1, dz: 0 },
  { dx: 0, dz: -1 },
];

export interface ShaftEntrance {
  plot: RealmPlot;
  face: EntranceFace;
  /** Stand here to go down (y = the standing level). */
  mine: RealmCell;
  crypt: RealmCell;
  /** The columns of the openings. */
  holes: { x: number; z: number }[];
  /** The openings' edge lies on this level (the highest ground under them); `low` = the lowest ground of the plot (the kerb reaches it). */
  level: number;
  low: number;
}

const stand = (g: RealmGrid, x: number, z: number): number => topSolid(g, x, z) + 1;

/** The openings of this land, or null: no shaft plot (the plate), or a gen 2 player built over them. */
export function shaftEntrance(g: RealmGrid): ShaftEntrance | null {
  const plots = tavernPlot(g);
  const p = plots.shaft;
  if (p.w < 3 || p.d < 3) return null;
  const cx = p.x0 + (p.w >> 1);
  const cz = p.z0 + (p.d >> 1);
  // Local right (u) and out through the face (v) to a column.
  const at = (f: EntranceFace, u: number, v: number): { x: number; z: number } => ({ x: cx + u * f.dz + v * f.dx, z: cz - u * f.dx + v * f.dz });
  // A face is open when a body can step onto both stand cells from the land outside.
  const open = (f: EntranceFace): boolean =>
    [-1, 1].every((u) => {
      const a = at(f, u, 1);
      const o = at(f, u, 2);
      const out = stand(g, o.x, o.z);
      return out >= 1 && !inPlot(plots.tavern, o.x, o.z) && !inPlot(plots.pond, o.x, o.z) && Math.abs(out - stand(g, a.x, a.z)) <= 1;
    });
  const face = FACES.find(open) ?? FACES[0]!;
  const cell = (u: number): RealmCell => {
    const c = at(face, u, 1);
    return { x: c.x, y: Math.max(1, stand(g, c.x, c.z)), z: c.z };
  };
  const mine = cell(-1);
  const crypt = cell(1);
  const holes = [-1, 0].flatMap((v) => [-1, 0, 1].map((u) => at(face, u, v)));
  if (g.gen === 2 && [...holes, mine, crypt].some((c) => stand(g, c.x, c.z) > groundAt(g.gen, g.seed, c.x, c.z) + 1)) return null;
  const ys = holes.map((c) => stand(g, c.x, c.z));
  return { plot: p, face, mine, crypt, holes, level: Math.max(1, ...ys), low: Math.max(0, Math.min(...ys, mine.y, crypt.y)) };
}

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

/** The walk's solid extras of a land: the tree trunks, the garden fence and (when the way down shows: `shaft`) the openings in the ground. */
export function withEntrances(trunks: ReadonlySet<string>, g: RealmGrid, shaft: boolean): Set<string> {
  const out = new Set(trunks);
  const solid = (x: number, z: number, lo: number, hi: number): void => {
    for (let y = lo; y < hi + REALM_ENTRANCE_UP; y++) out.add(realmKey({ x, y, z }));
  };
  for (const c of gardenFence(g)) solid(c.x, c.z, c.y, c.y);
  const e = shaft ? shaftEntrance(g) : null;
  for (const c of e?.holes ?? []) solid(c.x, c.z, Math.max(1, stand(g, c.x, c.z)), e!.level);
  return out;
}

/** Does the way down stand on this land? Older lands always; gen 2 once the crypt or the mine is open (staging.ts). */
export const shaftShown = (gen: number, open: (id: 'crypt' | 'mine') => boolean): boolean => gen !== 2 || open('crypt') || open('mine');
