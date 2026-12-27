// SURPRISE LADDER V3: opening a container FOR a player (vault 03 Ontwerp/Verrassingsladder.md 2 rules 6 to 8). Rolls it (surprise.ts) and
// puts everything straight in the bag at home through the ledger (reason 'pickup', note 'surprise <source> <tier>'), so no loss rule of a
// run touches it. The first container of a mode has fixed contents; Player.seen 'surprise:<mode>' counts the opened ones (no Book entry
// of its own, like 'served:'). Returns what the player had BEFORE it, for the card's NEW and Spare. Pure: rng and time come in.

import { SURPRISE_TIERS, type SurpriseTier } from './config/surprise.ts';
import { applyChange } from './ledger.ts';
import type { GameState } from './gameState.ts';
import { addSeen, isSeen, seenCount } from './seen.ts';
import { firstSurprise, getSurpriseSource, type RunEnd, openSurprise, sourceExtraRoll, SURPRISE_THEMES, type SurpriseLoot, type SurpriseMode, type SurpriseSourceId } from './surprise.ts';
import type { MaterialId, Rng, SeenMap } from './types.ts';
import type { DungeonRun } from './dungeon/run.ts';

export const surpriseSeenKey = (mode: SurpriseMode): string => `surprise:${mode}`;

/** V7: opened containers per source and tier, for the Book's Finds page (bookFinds.ts; no Book entry of its own, no SAVE field). */
export const surpriseTierSeenKey = (source: SurpriseSourceId, tier: SurpriseTier): string => `surprise:${source}:${tier}`;

/** True while the player never opened a container of this mode. Tavern: only pouches count (an evening chest opened first never costs the first pouch). */
export const firstSurprisePending = (seen: SeenMap, mode: SurpriseMode): boolean =>
  mode === 'tavern' ? SURPRISE_TIERS.every((t) => seenCount(seen, surpriseTierSeenKey('tavern_pouch', t)) === 0) : seenCount(seen, surpriseSeenKey(mode)) === 0;

/** An opened and paid container, as the client shows it. */
export interface GrantedSurprise {
  source: SurpriseSourceId;
  tier: SurpriseTier;
  first: boolean;
  loot: SurpriseLoot[];
  /** Of the loot: the ids ever found before. */
  seenBefore: string[];
  /** Of the theme's set: the pieces owned before. */
  ownedBefore: string[];
}

export function grantSurprise(state: GameState, s: { source: SurpriseSourceId; tier: SurpriseTier; first?: boolean; extraFloorRoll?: boolean }, rng: Rng, at: number): { state: GameState; opened: GrantedSurprise } {
  const src = getSurpriseSource(s.source);
  const p = state.player;
  const first = s.first === true && firstSurprisePending(p.seen, src.mode);
  const ownedBefore = (SURPRISE_THEMES[src.theme]?.pieces ?? []).map((x) => x.id).filter((id) => (p.wardrobe[id] ?? 0) > 0);
  const loot = first ? firstSurprise(src.mode).loot : openSurprise({ mode: src.mode, tier: s.tier }, rng, { owned: new Set(ownedBefore), ...(s.extraFloorRoll ? { extraFloorRoll: true } : {}) });
  const materials: Partial<Record<MaterialId, number>> = {};
  const addClothing: string[] = [];
  const addFurniture: string[] = [];
  for (const l of loot) {
    if (l.kind === 'floor') materials[l.item as MaterialId] = (materials[l.item as MaterialId] ?? 0) + l.qty;
    else for (let i = 0; i < l.qty; i++) (l.kind === 'set' ? addClothing : addFurniture).push(l.item);
  }
  const paid =
    applyChange(state, { reason: 'pickup', materials, ...(addClothing.length > 0 ? { addClothing } : {}), ...(addFurniture.length > 0 ? { addFurniture } : {}), note: `surprise ${s.source} ${s.tier}` }, at) ?? state;
  const next = { ...paid, player: { ...paid.player, seen: addSeen(addSeen(paid.player.seen, surpriseSeenKey(src.mode), 1, at), surpriseTierSeenKey(s.source, s.tier), 1, at) } };
  return { state: next, opened: { source: s.source, tier: s.tier, first, loot, seenBefore: loot.map((l) => l.item).filter((id) => isSeen(p.seen, id)), ownedBefore } };
}

/** A pouch or run chest a run just gave; x, y = where it lay (world px), `left` = its floor is gone (show it beside the avatar). */
export interface RunSurprise extends GrantedSurprise {
  depth: number;
  x: number;
  y: number;
  left?: true;
  /** Run chest (dungeon/runChest.ts): how the run ended (its odds), and whether every cache was open (one extra floor roll; the mine chest: always). */
  end?: RunEnd;
  extraFloorRoll?: true;
}

/** Pays every pouch and mine chest the last step opened (its 'pouch_open' events), in order. No such event = the same state and no rng drawn. */
export function grantRunSurprises(state: GameState, run: Pick<DungeonRun, 'events' | 'floor'>, rng: Rng, at: number): { state: GameState; opened: RunSurprise[] } {
  const opened: RunSurprise[] = [];
  let s = state;
  for (const e of run.events) {
    if (e.t !== 'pouch_open') continue;
    const source = e.chest ? 'mine_chest' : 'mine_pouch'; // R21-CHEST-1c: the vault's chest rolls one floor roll more
    const extra = sourceExtraRoll(source);
    const g = grantSurprise(s, { source, tier: e.tier, ...(e.first ? { first: true } : {}), ...(extra ? { extraFloorRoll: true } : {}) }, rng, at);
    s = g.state;
    // Swept on the way down: it came from the floor above, whose odds the card shows.
    const swept = run.events.some((x) => x.t === 'stairs') && e.left === true;
    opened.push({ ...g.opened, depth: run.floor - (swept ? 1 : 0), x: e.x, y: e.y, ...(e.left ? { left: true as const } : {}), ...(extra ? { extraFloorRoll: true as const } : {}) });
  }
  return { state: s, opened };
}
