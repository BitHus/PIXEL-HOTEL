// NC-1 ODD GUESTS (docs/RESEARCH-DEEP.md NC-1, ROADMAP NEXT 10 item 6): some ordinary guests are odd characters (a tipsy bard, a grumpy dwarf,
// a jittery clerk, a sleepy shepherd, the village gossip; shared/data/guestKinds.json) with their own arrive and leave lines and a fixed look.
// COSMETIC ONLY: they order, pay and wait like anyone (no number changes). Deterministic by the guest id (no rng): a guest is odd when
// |id| % ODD_GUEST_EVERY === ODD_GUEST_AT. The tipsy bard `sings`: song.ts lets a sing-along character start the song first. Pure.

import data from '../data/guestKinds.json';
import { ODD_GUEST_AT, ODD_GUEST_EVERY } from './config.ts';

/** D6 (owner 14 Dec): a visible gag the 3D view plays (look only): warming cold hands, the helmet set on the table, knitting. */
export type OddGag = 'warm' | 'helmet' | 'knit';

export interface OddKind {
  id: string;
  name: string;
  /** The seed of their look (guestLook), so an odd character always looks the same. */
  lookSeed: number;
  /** For the artist: what the character wears (3D looks later). */
  lookNotes: string;
  /** True = a sing-along character (song.ts picks them first). */
  sings?: boolean;
  /** D6: the gag the 3D view plays (absent = none). */
  gag?: OddGag;
  /** D6: clothing.json ids the 3D dressing puts on over the seeded look (never an ultra rare or legendary piece). */
  dress?: { hat?: string; outer?: string };
  lines: { arrive: string[]; leave: string[] };
}

export const ODD_KINDS: readonly OddKind[] = (data as { kinds: OddKind[] }).kinds;

export function oddKindOf(id: string | undefined): OddKind | undefined {
  return id ? ODD_KINDS.find((k) => k.id === id) : undefined;
}

/** The odd character a guest id is, or null (deterministic: only ids with |id| % ODD_GUEST_EVERY === ODD_GUEST_AT; the kinds take turns). */
export function oddKindFor(guestId: number): OddKind | null {
  const n = Math.abs(guestId);
  if (ODD_GUEST_EVERY <= 0 || ODD_KINDS.length === 0 || n % ODD_GUEST_EVERY !== ODD_GUEST_AT) return null;
  return ODD_KINDS[Math.floor(n / ODD_GUEST_EVERY) % ODD_KINDS.length]!;
}

/** One of the character's lines; `n` (the guest id) picks it, so the same guest always says the same. */
export function oddLine(k: OddKind, moment: keyof OddKind['lines'], n: number): string {
  const list = k.lines[moment];
  return list[Math.abs(Math.floor(n)) % list.length] ?? '';
}
