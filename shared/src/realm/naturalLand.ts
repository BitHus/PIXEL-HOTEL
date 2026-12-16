import { chunkKey, chunkOf, decodeRealm, storeChunk } from './codec.ts';
import { cell2, world2 } from './gen2/world.ts';
import { getCell, R2_COBBLE, R2_PATH, R2_TILLED, R_AIR, R_GRASS, R_STONE, R_WATER, setCell } from './grid.ts';
import { inPlot } from './plots.ts';
import type { RealmState } from './state.ts';

/** Strip the island's built scenery once on arrival. Ordinary chunk diffs keep the seeded base and older saves readable. */
export function naturalLand(r: RealmState): RealmState {
  if (r.gen !== 2) return r;
  const w = world2(r.seed);
  const g = decodeRealm(r);
  const dirty = new Map<string, { cx: number; cz: number }>();
  const stoneSites = w.sites.filter(s => ['gate', 'cairn', 'standing_stones', 'ruined_mill'].includes(s.kind));
  // Keep the entire support column when it carries a build, tree, crop or unfinished hit.
  const columns = new Map<number, boolean>();
  function untouched(x: number, z: number): boolean {
    const i = z * w.w + x;
    const known = columns.get(i);
    if (known !== undefined) return known;
    for (let y = w.top[i]!; y < g.h; y++) {
      const key = `${x},${y},${z}`;
      if (r.plants[key] || r.trees?.[key] || r.cracks[key] || getCell(g, x, y, z) !== cell2(w, x, y, z)) {
        columns.set(i, false);
        return false;
      }
    }
    columns.set(i, true);
    return true;
  }
  function replace(x: number, y: number, z: number, kind: number): void {
    if (!untouched(x, z)) return;
    setCell(g, x, y, z, kind);
    const chunk = chunkOf(x, z);
    dirty.set(chunkKey(chunk.cx, chunk.cz), chunk);
  }
  for (const [k, kind] of w.over) {
    const x = k % w.w;
    const z = Math.floor(k / w.w) % w.d;
    const y = Math.floor(k / (w.w * w.d));
    // Boulder scatter, the vent rim and the well's water are natural resources.
    if (kind === R_WATER || (kind === R_STONE && !stoneSites.some(s => inPlot(s.plot, x, z)))) continue;
    replace(x, y, z, R_AIR);
  }
  for (const [i, kind] of w.topKind.entries()) {
    if (kind === R2_PATH || kind === R2_COBBLE || kind === R2_TILLED) replace(i % w.w, w.top[i]!, Math.floor(i / w.w), R_GRASS);
  }
  if (!dirty.size) return r;
  const next = { ...r, chunks: { ...r.chunks } };
  for (const { cx, cz } of dirty.values()) storeChunk(next, g, cx, cz);
  return next;
}
