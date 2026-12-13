// TAVERN LOOK 13 DEC SLICE 2 (docs/PLAN-TAVERN-LOOK-10DEC.md L1, T2): where the tavern's warm LIGHT POOLS lie on the floor, from the
// placed items alone (pure): a gold pool over each table (at most POOL_TABLES, the first placed), a small warm pool under each working
// station (tap stand, stove, brewing barrel). The world draws them as one additive mesh (world.ts shellPools). Look only.
import { FURNITURE_TYPES, type FurnitureItem } from '@pixel-hotel/shared';

export interface PoolSpot {
  /** Centre in units (cells). */
  x: number;
  z: number;
  r: number;
  /** Strength 0..1 (the vertex alpha at the centre). */
  s: number;
  tone: 'gold' | 'orange';
}

/** At most this many table pools (plan L1). */
export const POOL_TABLES = 4;
const TYPES = new Map(FURNITURE_TYPES.map((t) => [t.id, t]));
const STATIONS = new Set(['tap_stand', 'stove', 'brewing_barrel']);
const isTable = (id: string): boolean => id.includes('table') && id !== 'prep_table' && id !== 'stall_table';

/** The pools for the items of one room (items not in a room or on a surface are skipped, except a tap stand on the bar). */
export function lightPoolPlan(items: readonly FurnitureItem[], roomId: number): PoolSpot[] {
  const out: PoolSpot[] = [];
  let tables = 0;
  for (const it of [...items].sort((a, b) => a.uid - b.uid)) {
    if (it.roomId !== roomId) continue;
    const t = TYPES.get(it.typeId);
    if (!t || t.wall) continue;
    const x = it.x / 32;
    const z = (it.y - t.d / 2) / 32;
    if (isTable(it.typeId) && it.onItemUid === null && tables < POOL_TABLES) {
      tables++;
      out.push({ x, z, r: 1.3 + Math.max(t.w, t.d) / 64, s: 0.16, tone: 'gold' });
    } else if (STATIONS.has(it.typeId)) out.push({ x, z, r: 0.9, s: 0.13, tone: 'orange' });
  }
  return out;
}
