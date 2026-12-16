import { BUILD_CELL } from '../config.ts';
import { chunkKey, chunkOf, decodeRealm, storeChunk } from './codec.ts';
import { ihash } from './gen2/imath.ts';
import { cell2, world2 } from './gen2/world.ts';
import { getCell, inside, kindIndex, R_AIR, R_LAVA, R_STONE, R_WATER, setCell, type RealmCell } from './grid.ts';
import { inPlot } from './plots.ts';
import type { RealmState } from './state.ts';
import { findSpawn } from './terrain.ts';

const GRANITE = 't:granite';
const OFFSETS = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]] as const;

/** The append-only palette remembers even a fully mined island. Reserve room for placing the block too. */
export function needsGraniteVeins(r: RealmState): boolean {
  const room = r.palette.includes('granite') ? 1 : 2;
  return r.gen === 2 && !r.palette.includes(GRANITE) && r.palette.length + room <= R_WATER;
}

/** Add a few exposed markers with shallow seams beneath. Never change the generator or the saved palette prefix. */
export function addGraniteVeins(r: RealmState): RealmState {
  if (!needsGraniteVeins(r)) return r;
  const w = world2(r.seed);
  const next = { ...r, palette: [...r.palette], chunks: { ...r.chunks } };
  const g = decodeRealm(next);
  const spawn = r.spawn ?? findSpawn(g);
  const granite = kindIndex(g, GRANITE);
  const reserved = new Set([...w.trees, ...w.pieces].map(p => p.z * w.w + p.x));
  for (const drop of r.drops) reserved.add(Math.floor(drop.y / BUILD_CELL) * w.w + Math.floor(drop.x / BUILD_CELL));
  const usable = (x: number, z: number) => {
    const i = z * w.w + x;
    if (!inside(g, x, 1, z) || reserved.has(i) || w.water[i] || w.path[i] || w.topKind[i] === R_LAVA) return false;
    if ((x - spawn.x) ** 2 + (z - spawn.z) ** 2 < 12 ** 2 || w.sites.some(s => inPlot(s.plot, x, z))) return false;
    // A tower, a tunnel, even an unfinished punch protects the entire column.
    for (let y = 0; y < g.h; y++) {
      const key = `${x},${y},${z}`;
      if (r.plants[key] || r.trees?.[key] || r.cracks[key] || getCell(g, x, y, z) !== cell2(w, x, y, z)) return false;
    }
    return true;
  };

  const rocks: RealmCell[] = [];
  for (const [k, kind] of w.over) {
    if (kind !== R_STONE) continue;
    const x = k % w.w, z = Math.floor(k / w.w) % w.d, y = Math.floor(k / (w.w * w.d));
    if (usable(x, z)) rocks.push({ x, y, z });
  }
  // An older island may have had its boulders mined. Try exposed mountain stone next.
  if (rocks.length < 5) {
    for (const [i, kind] of w.topKind.entries()) {
      if (kind !== R_STONE) continue;
      const x = i % w.w, z = Math.floor(i / w.w), y = w.top[i]!;
      if (getCell(g, x, y + 1, z) === R_AIR && usable(x, z)) rocks.push({ x, y, z });
    }
  }
  // If every outcrop is gone, retain a mining route in untouched dry columns outside the home area.
  if (!rocks.length) {
    for (let z = g.z0 + 2; z < g.z0 + g.size; z += 5) for (let x = g.x0 + 2; x < g.x0 + g.size; x += 5) {
      const i = z * w.w + x;
      if (w.top[i]! > 3 && usable(x, z)) rocks.push({ x, y: w.top[i]! - 3, z });
    }
  }
  const dirty = new Map<string, { cx: number; cz: number }>();
  const replace = (x: number, y: number, z: number) => {
    if (getCell(g, x, y, z) !== R_STONE) return;
    setCell(g, x, y, z, granite);
    const chunk = chunkOf(x, z);
    dirty.set(chunkKey(chunk.cx, chunk.cz), chunk);
  };
  rocks.sort((a, b) => ihash(a.x, a.z, r.seed) - ihash(b.x, b.z, r.seed));
  for (const rock of rocks.slice(0, 5)) {
    const depth = w.top[rock.z * w.w + rock.x]! - 3;
    for (const [dx, dz] of OFFSETS) {
      const x = rock.x + dx, z = rock.z + dz;
      if (usable(x, z)) replace(x, depth, z);
    }
    replace(rock.x, rock.y, rock.z);
  }
  for (const { cx, cz } of dirty.values()) storeChunk(next, g, cx, cz);
  return next;
}
