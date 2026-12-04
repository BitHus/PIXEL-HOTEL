// OUTSKIRTS (owner 4 Dec: 'too many houses inside the gates, and the little houses outside the walls look like toys'): the backdrop's
// miniature suburb roofs are gone; outside the south wall and the two low side walls stands ONE row of NORMAL-SIZE houses, built by the
// same house builder as the town (townHouses3d.ts houseFacade: tiled roofs, facades, House look v2), fronts turned to the town.
// They are looks only (never walked, no rules, not in TOWN.buildings): placed from the town size and its exits by a stable hash, never
// on a road, in the river, the fairground, an orchard or on a hill (townLandscape3d.ts landBlocked). Baked with the backdrop sides.
import type { HouseFront, TownBuilding, TownExit } from '@pixel-hotel/shared';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { landBlocked, roadSeed, roadSway } from './townLandscape3d.ts';

export type OutskirtSide = 'south' | 'west' | 'east';

/** One outskirt house: a town building (whole cells; col / row may lie past the town's edge) and the side it stands on. */
export interface OutskirtHouse {
  side: OutskirtSide;
  b: TownBuilding;
}

/** How far the row stands off the town's edge (cells): clear of the south wall (h + 0.75) and the side walls (0.7 thick). */
export const OUTSKIRT_GAP = 2;
/** Where the row runs along each side, past the town's corners (cells). */
const RUN_PAST = 5;
/** A house keeps this far (cells, from its nearest edge) from a road's middle line. */
const ROAD_CLEAR = 2.5;
const ROOFS = ['crimson', 'red', 'rust', 'slate', 'shingle', 'thatch', 'dusk', 'crimson'] as const;

/** The outskirt houses of a w x h town with these exits, in a stable order (south west-to-east, then west, then east, north-to-south). */
export function outskirtHouses(w: number, h: number, exits: readonly TownExit[]): OutskirtHouse[] {
  const out: OutskirtHouse[] = [];
  const sides: { side: OutskirtSide; dir: string; front: HouseFront; len: number; salt: number }[] = [
    { side: 'south', dir: 'down', front: 'up', len: w, salt: 41 },
    { side: 'west', dir: 'left', front: 'right', len: h, salt: 43 },
    { side: 'east', dir: 'right', front: 'left', len: h, salt: 47 },
  ];
  for (const s of sides) {
    const along = s.side === 'south';
    const roads = exits.filter((e) => e.dir === s.dir).map((e) => ({ at: along ? e.col : e.row, seed: roadSeed(e) }));
    let u = along ? -RUN_PAST : 1;
    const end = along ? s.len + RUN_PAST : s.len - 1;
    let n = 0;
    while (u < end) {
      const k = Math.round(u) + 100;
      const front = 4 + Math.floor(hash2(k, 1, s.salt) * 2); // 4 or 5 cells of frontage
      const deep = 3 + Math.floor(hash2(k, 2, s.salt) * 2); // 3 or 4 cells deep
      const u0 = Math.round(u);
      const u1 = u0 + front;
      const v0 = OUTSKIRT_GAP;
      const v1 = v0 + deep;
      const step = front + 2 + Math.floor(hash2(k, 3, s.salt) * 2);
      if (u1 > end) break;
      const onRoad = roads.some((r) => [v0, v1].some((v) => {
        const mid = r.at + roadSway(v, r.seed);
        return mid > u0 - ROAD_CLEAR && mid < u1 + ROAD_CLEAR;
      }));
      // The house's footprint in world cells.
      const x0 = along ? u0 : s.side === 'west' ? -v1 : w + v0;
      const z0 = along ? h + v0 : u0;
      const fw = along ? front : deep;
      const fd = along ? deep : front;
      const corners: [number, number][] = [[x0, z0], [x0 + fw, z0], [x0, z0 + fd], [x0 + fw, z0 + fd], [x0 + fw / 2, z0 + fd / 2]];
      if (onRoad || corners.some(([x, z]) => landBlocked(x, z, w, h, exits, 0.5))) {
        u += 1;
        continue;
      }
      const floors = hash2(k, 4, s.salt) > 0.45 ? 2 : 1;
      const r = hash2(k, 5, s.salt);
      const extras: string[] = [];
      if (floors === 2 && r < 0.4) extras.push('dormer');
      if (floors === 1 && r > 0.6) extras.push('shed');
      const b: TownBuilding = {
        typeId: `town_h_${fw}x${fd}`, col: x0, row: z0, w: fw, d: fd, floors, front: s.front,
        roof: ROOFS[Math.floor(hash2(k, 6, s.salt) * ROOFS.length)]!, name: `Outskirt ${s.side} ${n}`, block: `out_${s.side}`,
      };
      if (hash2(k, 7, s.salt) > 0.7) b.gable = true;
      if (extras.length > 0) b.extras = extras;
      out.push({ side: s.side, b });
      n++;
      u = u1 + (step - front);
    }
  }
  return out;
}
