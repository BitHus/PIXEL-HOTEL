// CS3 THE SOFT DAY CAP at the stalls (docs/RESEARCH-NEXT-BUILDS-3DEC.md Q4; OWNER OPEN, NOTES CASTLE SQUARE CS3): the basics never sell out
// and nothing has a shared stock; one PLAYER buys at most SQUARE_DAY_CAP of one furniture piece or one pack in a UTC day, then the seller
// says "back tomorrow". Seeds, blocks and potions (the basics) and hats and styles (yours once) never cap. Counted from the ledger (the
// buys' own entries: catalog "bought <id>", pack "<packId>"), so nothing new is stored. Pure: the time is passed in.

import { SQUARE_DAY_CAP, SQUARE_DAY_CAP_ENABLED } from './config.ts';
import type { GameState } from './gameState.ts';
import type { GoodsKind } from './square.ts';
import type { LedgerEntry } from './types.ts';

const DAY_MS = 86_400_000;

/** True for the goods a day cap applies to (furniture pieces and packs). */
export const dayCapped = (kind: GoodsKind): boolean => kind === 'furniture' || kind === 'packs';

/** The capped thing a ledger entry bought ("furniture:chair", "packs:basic_seeds"), or null. */
function boughtKey(e: LedgerEntry): string | null {
  if (e.reason === 'catalog' && e.note?.startsWith('bought ') && !e.note.slice(7).includes(' ')) return `furniture:${e.note.slice(7)}`;
  if (e.reason === 'pack' && e.note) return `packs:${e.note}`;
  return null;
}

/** Every capped buy of the player on the UTC day of `atMs`, by "kind:id" (one pass over the ledger; the time may run back, so no early stop). */
export function dayCounts(state: GameState, atMs: number): Map<string, number> {
  const from = Math.floor(atMs / DAY_MS) * DAY_MS;
  const out = new Map<string, number>();
  for (const e of state.ledger) {
    if (e.at < from || e.at >= from + DAY_MS || e.playerId !== state.player.id) continue;
    const k = boughtKey(e);
    if (k) out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

/** How many of this thing the player bought on the UTC day of `atMs`. */
export function boughtToday(state: GameState, kind: GoodsKind, id: string, atMs: number, counts = dayCounts(state, atMs)): number {
  return dayCapped(kind) ? (counts.get(`${kind}:${id}`) ?? 0) : 0;
}

/** How many more of this thing the player may buy today, or null when it never caps (basics, one-time goods). */
export function dayLeft(state: GameState, kind: GoodsKind, id: string, atMs: number, counts?: Map<string, number>, on = SQUARE_DAY_CAP_ENABLED): number | null {
  if (!on || !dayCapped(kind)) return null;
  return Math.max(0, SQUARE_DAY_CAP - boughtToday(state, kind, id, atMs, counts));
}
