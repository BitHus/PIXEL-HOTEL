// O2 SAVE SUMMARY: the few facts a player needs to choose between two saves (this device / the cloud): level, renown rank, coins
// (the gems wallet, shown as coins in 3D), how many things, and when it was saved. Pure and defensive: it reads a save FILE text
// ({ version, savedAt, state }) of any version without migrating it; a field it cannot read is null (the dialog leaves it out).
import { renownRankOf } from './renown.ts';

export interface SaveSummary {
  savedAt: number | null;
  level: number | null;
  /** 0 = no renown rank yet, 1..6. */
  renownRank: number | null;
  coins: number | null;
  /** Furniture pieces (placed or in the bag) + material units. */
  things: number | null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const obj = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** The summary of a save file text, or null when the text is not a save file at all. */
export function saveSummary(text: string | null): SaveSummary | null {
  if (text === null) return null;
  let file: Record<string, unknown> | null;
  try {
    file = obj(JSON.parse(text));
  } catch {
    return null;
  }
  if (!file) return null;
  const state = obj(file.state);
  const player = obj(state?.player);
  const wallet = obj(player?.wallet);
  const tavern = obj(state?.tavern);
  const renown = tavern ? (num(tavern.renown) ?? 0) : null;
  const rawItems = state?.items;
  const items = Array.isArray(rawItems) ? rawItems.length : null;
  const mats = obj(player?.materials);
  let units: number | null = mats ? 0 : null;
  if (mats) for (const v of Object.values(mats)) units = (units ?? 0) + Math.max(0, num(v) ?? 0);
  return {
    savedAt: num(file.savedAt),
    level: num(player?.level),
    renownRank: renown === null ? null : renownRankOf(renown),
    coins: num(wallet?.gems),
    things: items === null && units === null ? null : (items ?? 0) + (units ?? 0),
  };
}

/** 'just now', '5 min ago', '2 h ago', '3 days ago' (a clock in the future reads 'just now'). */
export function agoText(at: number | null, now: number): string {
  if (at === null) return 'unknown';
  const min = Math.floor(Math.max(0, now - at) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.floor(h / 24)} days ago`;
}

/** The lines the save choice shows for one side (fields that could not be read are left out). */
export function summaryLines(s: SaveSummary | null, now: number): string[] {
  if (!s) return [];
  const out: string[] = [];
  const top: string[] = [];
  if (s.level !== null) top.push(`Level ${s.level}`);
  if (s.renownRank !== null) top.push(s.renownRank === 0 ? 'no renown rank yet' : `renown rank ${s.renownRank}`);
  if (top.length) out.push(top.join(', '));
  const mid: string[] = [];
  if (s.coins !== null) mid.push(`${s.coins} ${s.coins === 1 ? 'gem' : 'gems'}`);
  if (s.things !== null) mid.push(`${s.things} things`);
  if (mid.length) out.push(mid.join(', '));
  out.push(`Last played ${agoText(s.savedAt, now)}`);
  return out;
}
