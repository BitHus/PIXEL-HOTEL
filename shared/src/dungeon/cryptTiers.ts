// CRYPT TIERS (config/cryptTiers.ts): the five harder crypts, what each adds, and its one-time prize. Pure.
// - run.tier (1..5; optional, an older saved run has none) is set by bank.ts startRun when the tier is open. Every tier is an Elder crypt
//   (run.elderTier), so a saved Elder crypt run from before counts as tier I.
// - Cleared = the Bone King felled in that tier, whatever happens after (his loot is safe by then too). finishRun writes the Player.seen
//   key 'crypttier:<n>' (like 'elder:'; no Book entry, no new save field) and pays the prize through the ledger, reason 'deed'.
// - The prizes are things that exist already; tiers II, IV and V also change the look of your own slash (slashTier; look only, no power).

import {
  CRYPT_TIERS_MAX, DUNGEON_BLOCK, ELDER_XP_MULT, TIER_GUARD_GAP_PX, TIER_GUARDS_FROM, TIER_HIT_PLUS, TIER_KING_GUARDS, TIER_KING_MIX_FROM, TIER_STAIRS_FROM,
  TIER_STAIRS_HEAL_MULT, TIER_TRAP_DARTS_PLUS, TIER_TRAP_SPIKES_PLUS, TIER_TRAPS_FROM,
} from '../config.ts';
import { getClothing } from '../clothing.ts';
import { getFurnitureType } from '../furniture.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { addSeen, seenCount } from '../seen.ts';
import type { SeenMap } from '../types.ts';
import { elderTierOpen, elderTypeOf } from './elders.ts';
import { isFloorBlock } from './grid.ts';
import { makeEnemy, type FloorPlan } from './layoutCommon.ts';
import type { DungeonRun } from './run.ts';

/** How your slash looks after a tier: plain, silver, blue or the one that leaves an echo. */
export type SlashLook = 'plain' | 'silver' | 'moon' | 'ghost';

export interface CryptTier {
  n: number;
  /** I to V. */
  mark: string;
  /** The one rule it adds, in one short line (every tier also hits harder: TIER_HIT_PLUS). */
  rule: string;
  prize: { kind: 'furniture' | 'clothing'; id: string };
  /** The slash you have from this tier on (missing = the one you had). */
  slash?: SlashLook;
}

/** Each prize is easier to spot than the one before: a thing on the floor, a banner, a mask, a throne, a cloak all can see. */
export const CRYPT_TIERS: readonly CryptTier[] = [
  { n: 1, mark: 'I', rule: `Elder foes hit harder, ${ELDER_XP_MULT}x xp`, prize: { kind: 'furniture', id: 'skull_trophy' } },
  { n: 2, mark: 'II', rule: 'Harder hits, stairs heal half', prize: { kind: 'furniture', id: 'kings_banner' }, slash: 'silver' },
  { n: 3, mark: 'III', rule: 'Harder hits, more traps', prize: { kind: 'clothing', id: 'hollow_mask' } },
  { n: 4, mark: 'IV', rule: 'Harder hits, a wilder king', prize: { kind: 'furniture', id: 'bone_throne' }, slash: 'moon' },
  { n: 5, mark: 'V', rule: "Harder hits, the king's guards", prize: { kind: 'clothing', id: 'vigil_cloak' }, slash: 'ghost' },
];

const SLASH_WORDS: Partial<Record<SlashLook, string>> = { silver: 'silver slash', moon: 'moonlit slash', ghost: 'ghost slash' };

/** The prize in words: "King's banner, silver slash". */
export function tierPrizeText(t: CryptTier): string {
  const name = t.prize.kind === 'clothing' ? (getClothing(t.prize.id)?.name ?? '') : getFurnitureType(t.prize.id).name;
  const slash = t.slash && SLASH_WORDS[t.slash];
  return slash ? `${name}, ${slash}` : name;
}

export function getCryptTier(n: number): CryptTier | null {
  return CRYPT_TIERS.find((t) => t.n === n) ?? null;
}

export function cryptTierKey(n: number): string {
  return `crypttier:${n}`;
}

export function cryptTierCleared(seen: SeenMap, n: number): boolean {
  return seenCount(seen, cryptTierKey(n)) > 0;
}

/** Tier I: the Bone King felled once; the others: the tier below cleared. */
export function cryptTierOpen(seen: SeenMap, n: number): boolean {
  if (!Number.isInteger(n) || n < 1 || n > CRYPT_TIERS_MAX || !elderTierOpen(seen)) return false;
  return n === 1 || cryptTierCleared(seen, n - 1);
}

/** The tier the door shows first: the highest open one. 0 = none open. */
export function topCryptTier(seen: SeenMap): number {
  let top = 0;
  while (cryptTierOpen(seen, top + 1)) top++;
  return top;
}

/** The slash of the highest cleared tier that has one. */
export function slashLookOf(seen: SeenMap): SlashLook {
  let look: SlashLook = 'plain';
  for (const t of CRYPT_TIERS) if (t.slash && cryptTierCleared(seen, t.n)) look = t.slash;
  return look;
}

/** The tier of a run: 0 = an ordinary one. */
export function runTier(r: Pick<DungeonRun, 'tier' | 'elderTier'>): number {
  return r.tier ?? (r.elderTier ? 1 : 0);
}

/** How much harder every hit on the player is. */
export function tierHitPlus(r: Pick<DungeonRun, 'tier'>): number {
  return r.tier ? (TIER_HIT_PLUS[r.tier - 1] ?? 0) : 0;
}

export function tierStairsMult(r: Pick<DungeonRun, 'tier'>): number {
  return (r.tier ?? 0) >= TIER_STAIRS_FROM ? TIER_STAIRS_HEAL_MULT : 1;
}

/** More traps on a floor of this tier. */
export function tierTraps(tier: number): { spikes: number; darts: number } {
  return tier >= TIER_TRAPS_FROM ? { spikes: TIER_TRAP_SPIKES_PLUS, darts: TIER_TRAP_DARTS_PLUS } : { spikes: 0, darts: 0 };
}

/** The seed of the king's mixed order (undefined = his fixed one). */
export function kingMixSeed(r: Pick<DungeonRun, 'tier' | 'seed'>): number | undefined {
  return (r.tier ?? 0) >= TIER_KING_MIX_FROM ? r.seed : undefined;
}

/** Tier V: the king's guards, elder skeletons on free floor beside him (no rng; the plan given is not changed). */
export function withKingGuards(plan: FloorPlan, floor: number, tier: number): FloorPlan {
  const king = tier >= TIER_GUARDS_FROM ? plan.enemies.find((e) => e.kind === 'bone_king') : undefined;
  if (!king) return plan;
  const cell = (x: number, y: number): string => `${Math.floor(x / DUNGEON_BLOCK)},${Math.floor(y / DUNGEON_BLOCK)}`;
  const taken = new Set([...plan.enemies, ...plan.chests].map((o) => cell(o.x, o.y)));
  for (const d of plan.map.decor ?? []) if (d.solid) taken.add(`${d.c},${d.r}`);
  let id = plan.enemies.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  const guards: FloorPlan['enemies'] = [];
  // Left and right first, then the slants, then before and behind him.
  for (const deg of [0, 180, 45, 135, 225, 315, 90, 270]) {
    if (guards.length >= TIER_KING_GUARDS) break;
    const x = king.x + Math.cos((deg * Math.PI) / 180) * TIER_GUARD_GAP_PX;
    const y = king.y + Math.sin((deg * Math.PI) / 180) * TIER_GUARD_GAP_PX;
    if (!isFloorBlock(plan.map, Math.floor(x / DUNGEON_BLOCK), Math.floor(y / DUNGEON_BLOCK)) || taken.has(cell(x, y))) continue;
    taken.add(cell(x, y));
    const e = makeEnemy(id++, 'skeleton', floor, x, y);
    const hp = Math.ceil(e.maxHp * elderTypeOf('skeleton')!.hpMult);
    guards.push({ ...e, elder: true, hp, maxHp: hp });
  }
  return { ...plan, enemies: [...plan.enemies, ...guards] };
}

/** The king fell in a tier: remember it, and the first time pay its prize. The same state for any other run. */
export function payCryptTier(state: GameState, run: DungeonRun, at: number): GameState {
  const t = run.place === 'crypt' && run.bossDefeated ? getCryptTier(runTier(run)) : null;
  if (!t) return state;
  const first = !cryptTierCleared(state.player.seen, t.n);
  const paid = first
    ? applyChange(state, { reason: 'deed', ...(t.prize.kind === 'clothing' ? { addClothing: [t.prize.id] } : { addFurniture: [t.prize.id] }), note: `crypt tier ${t.n}` }, at)
    : state;
  if (!paid) return state; // not paid = not marked: the next win tries again
  return { ...paid, player: { ...paid.player, seen: addSeen(paid.player.seen, cryptTierKey(t.n), 1, at) } };
}
