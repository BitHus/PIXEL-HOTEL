// GP3-7 COMPANION ROWS (docs/RESEARCH-GAMEPLAY-3DEC.md): a crop beside its fixed PARTNER (shared/data/companions.json, 8 pairs of crops that
// share a dish) grows faster. The rule runs at PLANT time only: the new plant and each partner on its 4 neighbour cells (room "c,r"; realm the
// hosts beside it on the same y) that is still growing get their time LEFT x COMPANION_GROW_MULT, ONCE per plant (Plant.companion), so a
// replanted neighbour never stacks a second boost and no plant ever takes under COMPANION_GROW_MULT of its own grow time. No penalty: a lone
// plant, a removed partner or a bad layout keeps the normal time. A spliced plant (`with`) grows a new seed, not its crop: it neither gets
// nor gives the boost. Pure (time passed in); no save bump (Plant.companion is optional).
import pairData from '../data/companions.json';
import { COMPANION_GROW_MULT } from './config.ts';
import type { Plant } from './room.ts';
import type { SeedId } from './types.ts';

export interface CompanionPair {
  a: SeedId;
  b: SeedId;
  /** The dish both crops go into (flavour; the Book / card line). */
  dish: string;
}

export const COMPANION_PAIRS: readonly CompanionPair[] = pairData as CompanionPair[];

const PARTNERS = new Map<string, Set<SeedId>>();
for (const p of COMPANION_PAIRS) {
  if (!PARTNERS.has(p.a)) PARTNERS.set(p.a, new Set());
  if (!PARTNERS.has(p.b)) PARTNERS.set(p.b, new Set());
  PARTNERS.get(p.a)?.add(p.b);
  PARTNERS.get(p.b)?.add(p.a);
}

/** The fixed partners of a seed (empty = none). */
export function companionsOf(seed: string): SeedId[] {
  return [...(PARTNERS.get(seed) ?? [])];
}

/** True if the two seeds are a companion pair (order free). */
export function arePartners(a: string, b: string): boolean {
  return PARTNERS.get(a)?.has(b as SeedId) ?? false;
}

/** True if these two plants count as companions (both plain crops of a pair; a spliced plant never counts). */
export function plantsAreCompanions(x: Plant, y: Plant): boolean {
  return !x.with && !y.with && arePartners(x.seed, y.seed);
}

/** The plant with the boost applied at `at` (time left x COMPANION_GROW_MULT), or the same plant when it may not get one (boosted, spliced, ripe). */
export function boostPlant(plant: Plant, at: number): Plant {
  if (plant.companion || plant.with || at >= plant.readyAt) return plant;
  const left = plant.readyAt - Math.max(at, plant.plantedAt);
  return { ...plant, readyAt: plant.readyAt - left + Math.ceil(left * COMPANION_GROW_MULT - 1e-6), companion: true };
}

/**
 * The plant map after a plant appeared at `key` (call it right after planting): the new plant and every companion among `neighbours` (keys
 * of the cells beside it) get the boost once. The same map comes back when nothing changed.
 */
export function applyCompanions(plants: Readonly<Record<string, Plant>>, key: string, neighbours: readonly string[], at: number): Record<string, Plant> {
  const here = plants[key];
  if (!here) return plants as Record<string, Plant>;
  let out: Record<string, Plant> | null = null;
  let boostHere = false;
  for (const k of neighbours) {
    const n = plants[k];
    if (!n || !plantsAreCompanions(here, n)) continue;
    boostHere = true;
    const b = boostPlant(n, at);
    if (b !== n) {
      out ??= { ...plants };
      out[k] = b;
    }
  }
  if (boostHere) {
    const b = boostPlant(here, at);
    if (b !== here) {
      out ??= { ...plants };
      out[key] = b;
    }
  }
  return out ?? (plants as Record<string, Plant>);
}

/** The 4 neighbour cells of a room cell ("c,r" keys). */
export function roomNeighbourKeys(c: number, r: number): string[] {
  return [`${c - 1},${r}`, `${c + 1},${r}`, `${c},${r - 1}`, `${c},${r + 1}`];
}

/** The 4 neighbour hosts of a realm host on the same y ("x,y,z" keys, realm/state.ts realmKey). */
export function realmNeighbourKeys(h: { x: number; y: number; z: number }): string[] {
  return [`${h.x - 1},${h.y},${h.z}`, `${h.x + 1},${h.y},${h.z}`, `${h.x},${h.y},${h.z - 1}`, `${h.x},${h.y},${h.z + 1}`];
}

/**
 * The CLIENT HINT: every companion pair standing side by side now, as [keyA, keyB] (each pair once, keyA < keyB), so the client can draw a
 * thin line between the two plants. `neighboursOf` gives the neighbour keys of a key (roomNeighbourKeys / realmNeighbourKeys).
 */
export function companionLinks(plants: Readonly<Record<string, Plant>>, neighboursOf: (key: string) => readonly string[]): [string, string][] {
  const out: [string, string][] = [];
  for (const [k, p] of Object.entries(plants)) {
    if (p.with || !PARTNERS.has(p.seed)) continue;
    for (const n of neighboursOf(k)) {
      if (n <= k) continue;
      const q = plants[n];
      if (q && plantsAreCompanions(p, q)) out.push([k, n]);
    }
  }
  return out;
}

/** neighboursOf for room keys "c,r". */
export function roomKeyNeighbours(key: string): string[] {
  const [c, r] = key.split(',').map(Number) as [number, number];
  return roomNeighbourKeys(c, r);
}

/** neighboursOf for realm keys "x,y,z". */
export function realmKeyNeighbours(key: string): string[] {
  const [x, y, z] = key.split(',').map(Number) as [number, number, number];
  return realmNeighbourKeys({ x, y, z });
}

/** The item-card line of a seed: "Grows 20% faster beside <partner>" (partners joined by "or"), or null for a seed without a partner. `nameOf` gives the display name. */
export function companionLine(seedId: string, nameOf: (id: string) => string = (id) => id): string | null {
  const partners = companionsOf(seedId);
  if (partners.length === 0) return null;
  const pct = Math.round((1 - COMPANION_GROW_MULT) * 100);
  return `Grows ${pct}% faster beside ${partners.map(nameOf).join(' or ')}`;
}
