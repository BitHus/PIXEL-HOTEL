// Folds the oldest ledger entries into per-reason counters (GameState.quests.folded) so the ledger stays small and achievements keep counting. Pure.

import type { GameState } from './gameState.ts';
import type { LedgerEntry } from './types.ts';
import { FOLD_BUCKET_MS, FOLD_HOURS_KEEP } from './config.ts';

export type Folded = Record<string, { n: number; made: number }>;

/** True when a ledger entry put something in the bag (a collected batch, a catch). */
export const entryMade = (e: LedgerEntry): boolean => Object.values(e.materials ?? {}).some((v) => (v ?? 0) > 0);
/** A dungeon or mine entry that ended in death or a carry-out (bank.ts writes the status last in the note). */
export const entryDead = (e: LedgerEntry): boolean => (e.note ?? '').endsWith(' dead');

/** Keeps the newest `keep` entries; the older ones are added to quests.folded under their reason (and reason:dead). */
export function foldLedger(state: GameState, keep: number): GameState {
  if (state.ledger.length <= keep) return state;
  const cut = state.ledger.length - keep;
  const folded: Folded = {};
  for (const [k, v] of Object.entries(state.quests.folded ?? {})) folded[k] = { ...v };
  const add = (key: string, made: boolean): void => {
    const f = (folded[key] ??= { n: 0, made: 0 });
    f.n++;
    if (made) f.made++;
  };
  const hours: Record<string, Folded> = {};
  for (const [h, per] of Object.entries(state.quests.foldedHours ?? {})) {
    hours[h] = {};
    for (const [k, v] of Object.entries(per)) hours[h]![k] = { ...v };
  }
  let newest = -Infinity;
  const addHour = (hour: number, key: string, made: boolean): void => {
    const per = (hours[String(hour)] ??= {});
    const f = (per[key] ??= { n: 0, made: 0 });
    f.n++;
    if (made) f.made++;
  };
  for (const e of state.ledger.slice(0, cut)) {
    const made = entryMade(e);
    const dead = entryDead(e);
    add(e.reason, made);
    if (dead) add(`${e.reason}:dead`, made);
    const hour = Math.floor(e.at / FOLD_BUCKET_MS);
    newest = Math.max(newest, hour);
    addHour(hour, e.reason, made);
    if (dead) addHour(hour, `${e.reason}:dead`, made);
  }
  for (const h of Object.keys(hours)) if (Number(h) < newest - FOLD_HOURS_KEEP) delete hours[h];
  return { ...state, ledger: state.ledger.slice(cut), quests: { ...state.quests, folded, foldedHours: hours } };
}
