// FV9 GIANT CROPS (docs/PLAN-FARM-REVIVAL-4DEC.md FV9, owner FV-Q4 yes): a ripe 3 x 3 of ONE giant crop (GIANT_CROPS) on the land,
// planted together (within GIANT_PLANT_SPAN_MS), unspliced and on one level, can be ONE giant. Derived from the saved plants, no SAVE
// field: the windows are tiled first-formed-first (the window whose last plant went in earliest wins, then x, z), every formed window
// uses its nine plants whatever its roll (a bigger field never gets more tries per plant), and the merge is a pure hash of the nine keys
// and plant times (GIANT_MERGE_CHANCE, no Math.random). A giant takes GIANT_HITS punches (the caller keeps the count, like lastHitAt) and
// bursts into max(GIANT_ITEMS roll, the nine plain harvests' crops) + GIANT_BONUS_ITEMS crops, the nine plain seed rolls and the
// nine plain gem rolls (28 Dec: a field that merges never gives less than its nine plants; no gems on top).
import { GIANT_BONUS_ITEMS, GIANT_CROPS, GIANT_ENABLED, GIANT_HITS, GIANT_ITEMS, GIANT_MERGE_CHANCE, GIANT_PLANT_SPAN_MS } from '../config/farmCare.ts';
import { harvestPlant, isRipe } from '../farm.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import type { Plant } from '../room.ts';
import { rngInt } from '../rng.ts';
import { seedGrows, seedRank } from '../seeds.ts';
import { blockHitCooldownOf, bonusesOf } from '../skillRules.ts';
import { fnv1a32 } from '../spliceRule.ts';
import type { MaterialId, Rng, SeedId } from '../types.ts';
import { ownedClothing } from '../wardrobe.ts';
import { grantXp } from '../xp.ts';
import { popRealmBreakDrops } from './drops.ts';
import { realmReachBonus, type RealmProblem } from './place.ts';
import { inRealmReach } from './reach.ts';
import type { RealmCell } from './grid.ts';
import { parseRealmKey, realmKey } from './state.ts';
import { feetCell } from './target.ts';
import type { RealmBody } from './walk.ts';

/** One formed 3 x 3 field (a giant when `merges` and `ripe`). */
export interface RealmGiantField {
  seed: SeedId;
  /** The nine host keys, row by row from the min corner. */
  keys: string[];
  /** The middle host (the giant stands on its top). */
  centre: RealmCell;
  /** The hash said yes (fixed for these nine plants). */
  merges: boolean;
  /** All nine are ripe at the asked time. */
  ripe: boolean;
}

const isGiantSeed = (seed: string): boolean => (GIANT_CROPS as readonly string[]).includes(seed);

/** The pure merge roll of nine plants (keys row by row, with their plant times): true with GIANT_MERGE_CHANCE. */
export function giantMerges(seed: string, keys: readonly string[], plantedAt: readonly number[]): boolean {
  const h = fnv1a32(`giant|${seed}|${keys.join(';')}|${plantedAt.join(';')}`);
  return h / 4294967296 < GIANT_MERGE_CHANCE;
}

/** Every formed 3 x 3 field of the plants at `at` (tiled first-formed-first; see the head). Empty when GIANT_ENABLED is off. */
export function realmGiantFields(plants: Readonly<Record<string, Plant>>, at: number): RealmGiantField[] {
  if (!GIANT_ENABLED) return [];
  const cands: { keys: string[]; seed: SeedId; formed: number; c: RealmCell }[] = [];
  for (const [key, p] of Object.entries(plants)) {
    if (p.with || !isGiantSeed(p.seed)) continue;
    const c = parseRealmKey(key);
    if (!c) continue;
    const keys: string[] = [];
    let lo = Infinity;
    let hi = -Infinity;
    for (let dz = 0; dz < 3 && keys.length === dz * 3; dz++) {
      for (let dx = 0; dx < 3; dx++) {
        const k = realmKey({ x: c.x + dx, y: c.y, z: c.z + dz });
        const q = plants[k];
        if (!q || q.with || q.seed !== p.seed) break;
        keys.push(k);
        lo = Math.min(lo, q.plantedAt);
        hi = Math.max(hi, q.plantedAt);
      }
    }
    if (keys.length === 9 && hi - lo <= GIANT_PLANT_SPAN_MS) cands.push({ keys, seed: p.seed, formed: hi, c });
  }
  cands.sort((a, b) => a.formed - b.formed || a.c.x - b.c.x || a.c.z - b.c.z || a.c.y - b.c.y);
  const used = new Set<string>();
  const out: RealmGiantField[] = [];
  for (const w of cands) {
    if (w.keys.some((k) => used.has(k))) continue;
    for (const k of w.keys) used.add(k);
    const merges = giantMerges(w.seed, w.keys, w.keys.map((k) => plants[k]!.plantedAt));
    out.push({ seed: w.seed, keys: w.keys, centre: { x: w.c.x + 1, y: w.c.y, z: w.c.z + 1 }, merges, ripe: w.keys.every((k) => isRipe(plants[k]!, at)) });
  }
  return out;
}

/** Empty ninth hosts for this seed. Even a failed roll reserves its nine plants. */
export function giantGaps(plants: Readonly<Record<string, Plant>>, seed: SeedId, at: number): RealmCell[] {
  if (!GIANT_ENABLED || !isGiantSeed(seed)) return [];
  const recent = Object.entries(plants).filter(([, p]) =>
    p.seed === seed && !p.with && p.plantedAt <= at && at - p.plantedAt <= GIANT_PLANT_SPAN_MS);
  if (recent.length < 8) return [];
  const used = new Set(realmGiantFields(plants, at).flatMap(f => f.keys));
  // Count each free plant in the nine possible squares containing it.
  const windows = new Map<string, number>();
  const gaps = new Map<string, RealmCell>();
  for (const [key] of recent) {
    const c = parseRealmKey(key);
    if (!c || used.has(key)) continue;
    for (let x = c.x - 2; x <= c.x; x++) for (let z = c.z - 2; z <= c.z; z++) {
      const corner = realmKey({ x, y: c.y, z });
      const count = (windows.get(corner) ?? 0) + 1;
      windows.set(corner, count);
      if (count !== 8) continue;
      for (let dx = 0; dx < 3; dx++) for (let dz = 0; dz < 3; dz++) {
        const cell = { x: x + dx, y: c.y, z: z + dz };
        const k = realmKey(cell);
        if (!plants[k]) gaps.set(k, cell);
      }
    }
  }
  return [...gaps.values()];
}

/** The ripe, merged giants at `at`. */
export function realmGiants(plants: Readonly<Record<string, Plant>>, at: number): RealmGiantField[] {
  return realmGiantFields(plants, at).filter((f) => f.merges && f.ripe);
}

/** The ripe giant the plant on `key` is part of, or null. */
export function realmGiantAt(plants: Readonly<Record<string, Plant>>, key: string, at: number): RealmGiantField | null {
  if (!plants[key] || !isGiantSeed(plants[key]!.seed)) return null;
  return realmGiants(plants, at).find((f) => f.keys.includes(key)) ?? null;
}

export type RealmGiantHit =
  | { ok: false; problem: RealmProblem }
  | { ok: true; done: false; hits: number; need: number }
  | { ok: true; done: true; state: GameState; seed: SeedId; crops: number; seeds: number };

/**
 * One punch on a giant (`host` = the plant hit, `hitsBefore` = the punches it took so far). Under GIANT_HITS: only the count. The last
 * punch harvests all nine in ONE ledger entry (reason 'harvest', note "giant:<seed>@realm@<centre>"): crops = max(GIANT_ITEMS roll,
 * the nine plain crop rolls) + GIANT_BONUS_ITEMS, seeds = the nine plain seed rolls, gems = the nine plain gem rolls, xp of nine harvests; with `ground` the
 * items pop on the centre as realm drops.
 */
export function hitRealmGiant(state: GameState, giant: RealmGiantField, host: RealmCell, at: number, lastHitAt: number, hitsBefore: number, rng: Rng, body: RealmBody | null, ground = true): RealmGiantHit {
  const bonus = bonusesOf(state.player);
  if (body && !inRealmReach(feetCell(body), host, realmReachBonus(state.player))) return { ok: false, problem: 'reach' };
  if (at - lastHitAt < blockHitCooldownOf(bonus)) return { ok: false, problem: 'cooldown' };
  const hits = hitsBefore + 1;
  if (hits < GIANT_HITS) return { ok: true, done: false, hits, need: GIANT_HITS };
  const grows = seedGrows(giant.seed);
  if (grows.kind !== 'material') return { ok: false, problem: 'unknown' };
  const owned = ownedClothing(state.player);
  let plain = 0;
  let seeds = 0;
  let gems = 0;
  for (const k of giant.keys) {
    const p = state.realm.plants[k];
    if (!p) return { ok: false, problem: 'no_plant' };
    const roll = harvestPlant(p, rng, owned, bonus);
    plain += roll.qty;
    seeds += roll.seedQty;
    gems += roll.gems;
  }
  const crops = Math.max(rngInt(rng, GIANT_ITEMS.min, GIANT_ITEMS.max), plain) + GIANT_BONUS_ITEMS;
  const materials: Partial<Record<MaterialId, number>> = { [grows.id]: crops };
  if (seeds > 0) materials[giant.seed] = (materials[giant.seed] ?? 0) + seeds;
  const centreKey = realmKey(giant.centre);
  const paid = applyChange(state, { reason: 'harvest', ...(ground ? {} : { materials }), ...(gems > 0 ? { gems } : {}), note: `giant:${giant.seed}@realm@${centreKey}` }, at);
  if (!paid) return { ok: false, problem: 'no_plant' };
  const plants = { ...paid.realm.plants };
  for (const k of giant.keys) delete plants[k];
  let done: GameState = { ...paid, realm: { ...paid.realm, plants } };
  for (let i = 0; i < giant.keys.length; i++) done = grantXp(done, { t: 'harvest', rank: seedRank(giant.seed) }, at);
  if (ground) done = popRealmBreakDrops(done, { x: giant.centre.x, y: giant.centre.y + 1, z: giant.centre.z }, materials, 'harvest', at);
  return { ok: true, done: true, state: done, seed: giant.seed, crops, seeds };
}
