import { describe, expect, it } from 'vitest';
import { REALM_AGENT_FINDS } from '../config/blocks.ts';
import { decodeRealm, newRealmTerrain } from './codec.ts';
import { kindOf, type RealmGrid } from './grid.ts';
import { agentFinds, terrainSpot } from './punch.ts';

// CINDER 19 Dec: a FOUND agent (REALM_AGENT_FINDS) that no wild cell of a fresh island can hand out is unmakeable (Live cinder was: the
// gen 2 vent touched only heath / grass / dirt). Every found agent must have at least one wild cell on every gen 2 island that offers it.

/** How many wild cells of the island can hand out `seed` (stops at `enough`). */
function findable(g: RealmGrid, seed: string, enough: number): number {
  const kinds = new Set(REALM_AGENT_FINDS.filter((f) => f.seed === seed).flatMap((f) => [...f.kinds]));
  let n = 0;
  for (let y = 0; y < g.h; y++)
    for (let z = g.z0; z < g.z0 + g.size; z++)
      for (let x = g.x0; x < g.x0 + g.size; x++) {
        const k = kindOf(g, x, y, z);
        if (!kinds.has(k)) continue;
        if (agentFinds(k, terrainSpot(g, { x, y, z })).some((f) => f.seed === seed) && ++n >= enough) return n;
      }
  return n;
}

describe('CINDER 19 Dec: every found agent can be found on a gen 2 island', () => {
  const islands = [7, 1238, 2469, 3700, 4931].map((seed) => decodeRealm(newRealmTerrain(seed, undefined, 2)));
  for (const seed of [...new Set(REALM_AGENT_FINDS.map((f) => f.seed))]) {
    it(`${seed} has wild cells that hand it out on every island`, () => {
      for (const g of islands) expect(findable(g, seed, 20), `${seed} on island ${g.seed}`).toBeGreaterThanOrEqual(20);
    });
  }

  it('live cinder: the rock under the vent counts, the rock far from it does not, and the supply stays small', () => {
    for (const g of islands) {
      let vent: [number, number, number] | null = null;
      for (let y = 0; y < g.h && !vent; y++)
        for (let z = g.z0; z < g.z0 + g.size && !vent; z++) for (let x = g.x0; x < g.x0 + g.size && !vent; x++) if (kindOf(g, x, y, z) === 'lava') vent = [x, y, z];
      expect(vent, `island ${g.seed} has its vent`).not.toBeNull();
      const [vx, vy, vz] = vent!;
      // a wild rock straight under the vent
      let y = vy - 1;
      while (y > 0 && kindOf(g, vx, y, vz) !== 't:stone') y--;
      expect(terrainSpot(g, { x: vx, y, z: vz }).lava).toBe(true);
      // a rock 3 columns away is too far
      expect(terrainSpot(g, { x: vx + 3, y, z: vz }).lava).toBe(false);
      // the whole island: only a small, finite pocket of rock is 'beside lava' (5 x 5 columns under the vent)
      const n = findable(g, 'cinder_seed', 1e9);
      expect(n).toBeGreaterThanOrEqual(100);
      expect(n).toBeLessThanOrEqual(300);
    }
  });
});
