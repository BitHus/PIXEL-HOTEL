// D-TR6 HOUSE SIGNATURE (docs/ROADMAP.md WAVE D; docs/RESEARCH-DEEP-TRAVELLERS-REST.md D-TR6). Pure.
// Your best-selling DISH (most handed over, Player.seen 'served:<item>', at least SIGNATURE_MIN_SERVED) is the house signature and carries a name
// from the word lists in shared/data/signature.json ("The Barrel-Hearth Special"): words from the list only, never free text (chat safety, brief 13).
// The name is a seeded pick (player id + dish); Rename steps to the next pair (free, cycles). Every sale of it gives SIGNATURE_RENOWN renown:
// renown only, NO gems, gold or items (balanceFaucets.ts tidyAndSignatureGems gate). Shown on the bar Menu panel and the night card.
// Saved as the optional TavernState.signature { item, pick } (missing = pick 0; no SAVE bump). When another dish overtakes, the name follows it.

import words from '../data/signature.json';
import { SIGNATURE_ENABLED, SIGNATURE_MIN_SERVED, SIGNATURE_RENOWN } from './config.ts';
import { FOOD_TYPES, getMaterialType } from './materials.ts';
import { seenCount, servedKey } from './seen.ts';
import type { MaterialId, SeenMap } from './types.ts';

export const SIGNATURE_FIRST: readonly string[] = words.first;
export const SIGNATURE_SECOND: readonly string[] = words.second;

/** The saved choice: the rename step for one dish. */
export interface SignatureState {
  item: string;
  pick: number;
}

/** What the Menu panel and the night card show. */
export interface SignatureView {
  item: string;
  /** "The Barrel-Hearth Special". */
  name: string;
  /** The dish's own name ("Roasted turnip"). */
  dish: string;
  served: number;
  renown: number;
}

/** FNV-1a 32-bit (stable across runs; no rng in rules). */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** The best-selling dish (ties: the lower id), null while none has SIGNATURE_MIN_SERVED. */
export function bestSellingDish(seen: SeenMap): string | null {
  let best: string | null = null;
  let bestN = SIGNATURE_MIN_SERVED - 1;
  for (const f of FOOD_TYPES) {
    const n = seenCount(seen, servedKey(f.id));
    if (n > bestN || (n === bestN && best !== null && f.id < best)) {
      best = f.id;
      bestN = n;
    }
  }
  return best;
}

/** The signature's name for `item`, step `pick`, seeded by the player id. Every (item, seed) walks all 24 x 24 pairs as pick grows. */
export function signatureName(item: string, pick: number, seed: number | string): string {
  const a = SIGNATURE_FIRST.length;
  const b = SIGNATURE_SECOND.length;
  const h = hash(`${seed}:${item}`);
  const p = Math.max(0, Math.floor(pick));
  const first = SIGNATURE_FIRST[(h + p) % a];
  const second = SIGNATURE_SECOND[(Math.floor(h / a) + Math.floor(p / a) + p) % b];
  return `The ${first} ${second}`;
}

/** The rename step in use for `item` (another dish's saved step does not carry over). */
function pickFor(s: SignatureState | undefined, item: string): number {
  return s && s.item === item ? s.pick : 0;
}

/** The house signature now, or null (none yet, or switched off). */
export function signatureView(state: { player: { id: number; seen: SeenMap }; tavern: { signature?: SignatureState } }): SignatureView | null {
  if (!SIGNATURE_ENABLED) return null;
  const item = bestSellingDish(state.player.seen);
  if (!item) return null;
  return { item, name: signatureName(item, pickFor(state.tavern.signature, item), state.player.id), dish: getMaterialType(item as MaterialId).name, served: seenCount(state.player.seen, servedKey(item)), renown: SIGNATURE_RENOWN };
}

/** Rename: the next word pair for the current signature. Null when there is none. */
export function renameSignature<T extends { player: { id: number; seen: SeenMap }; tavern: { signature?: SignatureState } }>(state: T): T | null {
  const v = signatureView(state);
  if (!v) return null;
  return { ...state, tavern: { ...state.tavern, signature: { item: v.item, pick: pickFor(state.tavern.signature, v.item) + 1 } } };
}

/** Renown for handing over `item`: SIGNATURE_RENOWN when it is the house signature (read BEFORE this hand-over is counted), else 0. */
export function signatureRenown(state: { player: { id: number; seen: SeenMap }; tavern: { signature?: SignatureState } }, item: string): number {
  return signatureView(state)?.item === item ? SIGNATURE_RENOWN : 0;
}

/** The Menu panel line. */
export function signatureLine(v: SignatureView): string {
  return `House signature: ${v.name} (${v.dish}), served ${v.served}. +${v.renown} renown a sale.`;
}

/** The hint while there is no signature yet. */
export function signatureHint(): string {
  return `Serve one dish ${SIGNATURE_MIN_SERVED} times: your best seller becomes the house signature.`;
}

/** The night card line. */
export function signatureNightLine(v: SignatureView): string {
  return `House signature: ${v.name} (${v.dish}).`;
}
