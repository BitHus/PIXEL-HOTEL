import { REALM_GRASS_CAP, REALM_GRASS_MS } from '../config/realm.ts';
import type { Rng } from '../types.ts';
import { getCell, kindOf, R_AIR, realmPaletteFull, type RealmCell, type RealmGrid } from './grid.ts';
import { changedChunks, writeRealmCell } from './place.ts';
import { protectedPlot } from './plots.ts';
import { realmKey, type RealmState } from './state.ts';

const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** A single scan per due tick. Water, overhangs and even a floating roof close the column. */
function exposed(g: RealmGrid, x: number, y: number, z: number): boolean {
  for (let h = y + 1; h < g.h; h++) if (getCell(g, x, h, z) !== R_AIR) return false;
  return true;
}

/** Like placement, updates the decoded cache and returns a fresh saved diff. The @ suffix
 * keeps a player's block out of all wild terrain rewards and preserves line undo. */
export function growGrass(realm: RealmState, g: RealmGrid, since: number, now: number, rng: Rng) {
  const ticks = Math.floor((now - since) / REALM_GRASS_MS);
  const changed: { cx: number; cz: number }[] = [];
  if (!(ticks > 0)) return { realm, at: since, count: 0, changed };
  const at = now - ((now - since) % REALM_GRASS_MS);
  const candidates = new Map<string, RealmCell>();
  function consider(x: number, y: number, z: number) {
    const kind = kindOf(g, x, y, z);
    if (kind !== 't:dirt' && kind !== 'dirt') return;
    if (kind === 'dirt' && realmPaletteFull(g, 'dirt@grass')) return;
    const cell = { x, y, z };
    const key = realmKey(cell);
    if (realm.plants[key] || realm.trees?.[key] || protectedPlot(g, x, z) || !exposed(g, x, y, z)) return;
    if (sides.some(([dx, dz]) => {
      const k = kindOf(g, x + dx, y, z + dz);
      return (k === 'grass' || k === 'dirt@grass') && exposed(g, x + dx, y, z + dz);
    })) candidates.set(key, cell);
  }
  for (let z = g.z0; z < g.z0 + g.size; z++) {
    for (let x = g.x0; x < g.x0 + g.size; x++) {
      let y = g.h - 1;
      while (y > 0 && getCell(g, x, y, z) === R_AIR) y--;
      if (y > 0) consider(x, y, z);
    }
  }
  let count = 0;
  while (count < Math.min(ticks, REALM_GRASS_CAP) && candidates.size) {
    const cell = [...candidates.values()][Math.floor(rng() * candidates.size)]!;
    candidates.delete(realmKey(cell));
    const { x, y, z } = cell;
    const grass = kindOf(g, x, y, z) === 'dirt' ? 'dirt@grass' : 'grass';
    realm = writeRealmCell(realm, g, cell, grass);
    changed.push(...changedChunks(cell));
    count++;
    for (const [dx, dz] of sides) consider(x + dx, y, z + dz);
  }
  return { realm, at, count, changed };
}
