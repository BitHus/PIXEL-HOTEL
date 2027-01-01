// SURPRISE LADDER V3: opening a container FOR a player (vault 03 Ontwerp/Verrassingsladder.md 2 rules 6 to 8). Rolls it (surprise.ts) and
// puts everything straight in the bag at home through the ledger (reason 'pickup', note 'surprise <source> <tier>'), so no loss rule of a
// run touches it. The first container of a mode has fixed contents; Player.seen 'surprise:<mode>' counts the opened ones (no Book entry
// of its own, like 'served:'). The pouches and chests of the mine, the crypt and the water come closed in the bag first (closedFinds.ts). Returns what the player had BEFORE it, for the card's NEW and Spare. Pure: rng and time come in.

import { SURPRISE_TIERS, type SurpriseTier } from './config/surprise.ts';
import { applyChange } from './ledger.ts';
import type { GameState } from './gameState.ts';
import { addSeen, isSeen, seenCount } from './seen.ts';
import { firstSurprise, getSurpriseSource, openSurprise, SURPRISE_SOURCES, SURPRISE_THEMES, type SurpriseLoot, type SurpriseMode, type SurpriseSourceId } from './surprise.ts';
import type { ClosedFind, MaterialId, Rng, SeenMap } from './types.ts';

export const surpriseSeenKey = (mode: SurpriseMode): string => `surprise:${mode}`;

/** V7: opened containers per source and tier, for the Book's Finds page (bookFinds.ts; no Book entry of its own, no SAVE field). */
export const surpriseTierSeenKey = (source: SurpriseSourceId, tier: SurpriseTier): string => `surprise:${source}:${tier}`;

/**
 * True while the player never had a container of this mode: none opened, and none closed in the bag (the first one is reserved the moment it is found).
 * Tavern: only pouches count (an evening chest opened first never costs the first pouch).
 */
export const firstSurprisePending = (p: { seen: SeenMap; closedFinds?: readonly ClosedFind[] }, mode: SurpriseMode): boolean =>
  mode === 'tavern'
    ? SURPRISE_TIERS.every((t) => seenCount(p.seen, surpriseTierSeenKey('tavern_pouch', t)) === 0)
    : seenCount(p.seen, surpriseSeenKey(mode)) === 0 && !(p.closedFinds ?? []).some((f) => SURPRISE_SOURCES.some((s) => s.id === f.source && s.mode === mode));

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

interface Opening {
  source: SurpriseSourceId;
  tier: SurpriseTier;
  first?: boolean;
  extraFloorRoll?: boolean;
}

export function grantSurprise(state: GameState, s: Opening, rng: Rng, at: number): { state: GameState; opened: GrantedSurprise } {
  return payOpening(state, { ...s, first: s.first === true && firstSurprisePending(state.player, getSurpriseSource(s.source).mode) }, rng, at)!;
}

/** Rolls and pays one container. `closed` = the id of the closed find it was: it leaves the bag in the same ledger change. Null = the ledger refused. */
export function payOpening(state: GameState, s: Opening, rng: Rng, at: number, closed?: number): { state: GameState; opened: GrantedSurprise } | null {
  const src = getSurpriseSource(s.source);
  const p = state.player;
  const first = s.first === true;
  const ownedBefore = (SURPRISE_THEMES[src.theme]?.pieces ?? []).map((x) => x.id).filter((id) => (p.wardrobe[id] ?? 0) > 0);
  const loot = first ? firstSurprise(src.mode).loot : openSurprise({ mode: src.mode, tier: s.tier }, rng, { owned: new Set(ownedBefore), ...(s.extraFloorRoll ? { extraFloorRoll: true } : {}) });
  const materials: Partial<Record<MaterialId, number>> = {};
  const addClothing: string[] = [];
  const addFurniture: string[] = [];
  for (const l of loot) {
    if (l.kind === 'floor') materials[l.item as MaterialId] = (materials[l.item as MaterialId] ?? 0) + l.qty;
    else for (let i = 0; i < l.qty; i++) (l.kind === 'set' ? addClothing : addFurniture).push(l.item);
  }
  const paid = applyChange(state, { reason: 'pickup', materials, ...(closed === undefined ? {} : { removeFinds: [closed] }), ...(addClothing.length > 0 ? { addClothing } : {}), ...(addFurniture.length > 0 ? { addFurniture } : {}), note: `surprise ${s.source} ${s.tier}` }, at);
  if (!paid) return null;
  const next = { ...paid, player: { ...paid.player, seen: addSeen(addSeen(paid.player.seen, surpriseSeenKey(src.mode), 1, at), surpriseTierSeenKey(s.source, s.tier), 1, at) } };
  return { state: next, opened: { source: s.source, tier: s.tier, first, loot, seenBefore: loot.map((l) => l.item).filter((id) => isSeen(p.seen, id)), ownedBefore } };
}
