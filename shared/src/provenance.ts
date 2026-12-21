// R21-ITEM-2 PROVENANCE (pattern: Pixel Worlds 'keep a detail of an item's origin', vault note 'Een vondst tentoonstellen', our own form):
// every item card says since when this thing is in YOUR Book and how many you found, from Player.seen (no new field, no save change).
// Pure, UTC dates so the same text shows on every device. Enemy and counter keys (with ':') are no items and give nothing.
import type { SeenMap } from './types.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Yours since 3 Dec 2026 · 12 found" (singular "1 found"), or null when this id was never found. */
export function provenanceText(seen: Readonly<SeenMap>, id: string): string | null {
  if (id.includes(':')) return null;
  const e = seen[id];
  if (!e || !(e.count > 0) || !Number.isFinite(e.firstSeenAt)) return null;
  const d = new Date(e.firstSeenAt);
  return `Yours since ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} · ${e.count} found`;
}
