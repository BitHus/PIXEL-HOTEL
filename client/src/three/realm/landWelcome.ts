// WARM LAND 23 DEC (playtest: the land was the weakest place, a grey-mauve blur with nothing to walk to): the PURE plan of the welcome.
//   lampSpot      where the tall way lantern stands: a corner between four cells just behind the arrival point, off the path. It depends on the
//                 seed only, so it never jumps to another place; lampStands says if it shows: anything built, dug or planted there hides it.
//   pathStones    small stones and tufts along both edges of the winding path (pieces like the meadow's: a changed cell drops its piece).
//   calmMeadow    the meadow's little things keep to the path and the outer ring; the middle stays open for building.
// Decor only: no block, no rule, nothing saved, nothing in the way. Gen 2 lands only.
import { getCell, groundAt, type Piece, R_AIR, R_GRASS, type RealmGrid, type RealmState, tavernPlot, topSolid, world2 } from '@pixel-hotel/shared';
import { PATH_BEND } from '../fx/groundPaint.ts';
import { decalHash } from './groundDecals.ts';
import { landPathSegs, type PathSeg } from './landPath.ts';

type Things = Pick<RealmState, 'plants' | 'trees'>;
type Spot = { x: number; z: number };

/** A point of the winding path at share t (0..1), the JS twin of windD in fx/groundPaint.ts, and the unit direction across it. */
export function pathPoint(s: PathSeg, t: number): { x: number; z: number; nx: number; nz: number } {
  const dx = s[2] - s[0];
  const dz = s[3] - s[1];
  const l = Math.hypot(dx, dz) || 1;
  const ss = (a: number, b: number): number => {
    const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  const nx = -dz / l;
  const nz = dx / l;
  const swing = Math.sin(t * l * 0.42 + s[0]) * PATH_BEND * ss(0, 0.25) * ss(1, 0.75);
  return { x: s[0] + dx * t + nx * swing, z: s[1] + dz * t + nz * swing, nx, nz };
}

/** Distance from (x, z) to the nearest path (sampled every half block). */
export function pathDistance(segs: readonly PathSeg[], x: number, z: number): number {
  let best = Infinity;
  for (const s of segs) {
    const n = Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) * 2);
    for (let i = 0; i <= n; i++) {
      const p = pathPoint(s, i / n);
      best = Math.min(best, Math.hypot(p.x - x, p.z - z));
    }
  }
  return best;
}

/** Corners round the arrival point, best first: beside it seen from all four camera corners (the diagonals would hide the player behind the
 * post from one side), so the diagonals come last. */
const LAMP_CORNERS: readonly (readonly [number, number])[] = [[-2, 0], [0, -2], [-2, 1], [1, -2], [0, -3], [-3, 0], [1, -3], [-3, 1], [3, 0], [3, 1], [0, 3], [1, 3], [4, 0], [0, 4], [-1, -3], [-3, -1], [-2, -2], [3, -2], [-2, 3], [3, 3]];

/** The four cells round the corner (x, z). */
const around = (c: Spot): Spot[] => [{ x: c.x - 1, z: c.z - 1 }, { x: c.x, z: c.z - 1 }, { x: c.x - 1, z: c.z }, { x: c.x, z: c.z }];

/** The way lantern's corner on this seed (y = the ground's top), or null. Seed only: the same answer whatever the player built. */
export function lampSpot(g: Pick<RealmGrid, 'gen' | 'seed' | 'size'>, reserved: readonly Spot[]): { x: number; y: number; z: number } | null {
  if (g.gen !== 2) return null;
  const w = world2(g.seed);
  const plots = tavernPlot(g);
  // Planned round the pond's path and the old path to the way down (gone since 30 Dec), so on every land it stays where it was.
  const { door, shaft } = plots;
  const segs: PathSeg[] = [...landPathSegs(g).slice(0, 1), [door.x + 0.5, door.z + 0.5, shaft.x0 + shaft.w / 2, shaft.z0 + shaft.d / 2]];
  const taken = new Set([...w.trees, ...w.pieces, ...reserved].map((p) => `${p.x},${p.z}`));
  const inPond = (c: Spot): boolean => c.x >= plots.pond.x0 - 1 && c.x <= plots.pond.x0 + plots.pond.w && c.z >= plots.pond.z0 - 1 && c.z <= plots.pond.z0 + plots.pond.d;
  for (const [dx, dz] of LAMP_CORNERS) {
    const c = { x: plots.door.x + dx, z: plots.door.z + dz };
    if (pathDistance(segs, c.x, c.z) < 1.35) continue;
    const cells = around(c);
    const y = groundAt(g.gen, g.seed, c.x, c.z);
    if (cells.some((q) => taken.has(`${q.x},${q.z}`) || inPond(q) || groundAt(g.gen, g.seed, q.x, q.z) !== y)) continue;
    return { x: c.x, y: y + 1, z: c.z };
  }
  return null;
}

const cellHash = (x: number, z: number, salt: number): number => decalHash(0, x, z, salt);

/** An untouched grass cell with nothing on it. */
function wildGrass(g: RealmGrid, r: Things, x: number, z: number): number | null {
  const y = topSolid(g, x, z);
  if (y < 0 || y !== groundAt(g.gen, g.seed, x, z) || getCell(g, x, y, z) !== R_GRASS || getCell(g, x, y + 1, z) !== R_AIR) return null;
  const k = `${x},${y},${z}`;
  return r.plants[k] || r.trees?.[k] ? null : y;
}

/** The lantern shows only while its four cells are as the seed made them. */
export const lampStands = (g: RealmGrid, r: Things, at: { x: number; y: number; z: number }): boolean => around(at).every((c) => wildGrass(g, r, c.x, c.z) === at.y - 1);

/** How far from the middle of the path its stones lie. */
const EDGE = 1.25;
/** One place along the path per this many blocks. */
const STEP = 0.85;

export function pathStones(g: RealmGrid, r: Things, reserved: readonly Spot[]): Piece[] {
  if (g.gen !== 2) return [];
  const w = world2(g.seed);
  const segs = landPathSegs(g);
  const door = tavernPlot(g).door;
  const taken = new Set([...w.trees, ...w.pieces, ...reserved].map((p) => `${p.x},${p.z}`));
  const out: Piece[] = [];
  segs.forEach((s, k) => {
    const n = Math.floor(Math.hypot(s[2] - s[0], s[3] - s[1]) / STEP);
    for (let i = 1; i < n; i++)
      for (const side of [-1, 1]) {
        const p = pathPoint(s, i / n);
        const x = Math.floor(p.x + p.nx * side * EDGE);
        const z = Math.floor(p.z + p.nz * side * EDGE);
        const key = `${x},${z}`;
        if (cellHash(x, z, 40 + k) > 0.55 || taken.has(key) || Math.max(Math.abs(x - door.x), Math.abs(z - door.z)) < 2) continue;
        if (pathDistance(segs, x + 0.5, z + 0.5) < 0.95) continue; // never on the path itself
        const y = wildGrass(g, r, x, z);
        if (y === null) continue;
        taken.add(key);
        out.push({ x, z, y: y + 1, kind: cellHash(x, z, 44) < 0.7 ? 'pebbles' : 'tuft' });
      }
  });
  return out;
}

/** The meadow pieces without the clutter in the building middle: all of them near the path and from 8 blocks out, one in five between. */
export function calmMeadow(g: RealmGrid, list: readonly Piece[]): Piece[] {
  const segs = landPathSegs(g);
  const door = tavernPlot(g).door;
  return list.filter((p) => Math.hypot(p.x - door.x, p.z - door.z) >= 8 || pathDistance(segs, p.x + 0.5, p.z + 0.5) < 2.4 || cellHash(p.x, p.z, 47) < 0.2);
}
