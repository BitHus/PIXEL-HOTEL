// D-TR2 HOUSE CHEER (docs/ROADMAP.md WAVE D; docs/RESEARCH-DEEP-TRAVELLERS-REST.md D-TR2): a rolling mood gauge of the whole house. Pure.
// Every guest who leaves adds a mark to a ring of the last CHEER_RING: 2 = paid and delighted (a perfect pour or a house bonus on the order),
// 1 = paid, 0 = left unhappy. The gauge is the ring's share of the best (all 2s) as 0..CHEER_MAX, never under CHEER_FLOOR: a sad or empty house
// rests at neutral, it never hurts. The upside is capped and pays NOTHING (no gems, gold, items or arrivals; balanceFaucets.ts gate): it shows
// as a gauge by the renown row, a glow on the OPEN sign when roaring, and one line on the night card (tavernNightWhy.ts).
// Saved as the optional TavernState.cheer (missing = empty ring; no SAVE bump).

import { CHEER_FLOOR, CHEER_MAX, CHEER_RING, CHEER_ROARING, CHEER_WARM } from './config.ts';

/** How one guest left: 0 unhappy, 1 paid, 2 paid and delighted. */
export type CheerMark = 0 | 1 | 2;

export type CheerTier = 'calm' | 'warm' | 'roaring';

/** The mark of a paying guest: delighted when the order had a perfect pour or a house bonus (variety, seat comfort, a regular). */
export function paidMark(o: { perfect?: boolean; extra?: number }): CheerMark {
  return o.perfect === true || (o.extra ?? 0) > 0 ? 2 : 1;
}

/** The ring with `mark` added, the oldest dropped past CHEER_RING. */
export function pushCheer(ring: readonly CheerMark[] | undefined, mark: CheerMark): CheerMark[] {
  const next = [...(ring ?? []), mark];
  return next.length > CHEER_RING ? next.slice(next.length - CHEER_RING) : next;
}

/** The gauge 0..CHEER_MAX (whole), never under CHEER_FLOOR. An empty ring = the floor. */
export function cheerOf(ring: readonly CheerMark[] | undefined): number {
  const r = (ring ?? []).slice(-CHEER_RING);
  const sum = r.reduce<number>((a, m) => a + Math.max(0, Math.min(2, m)), 0);
  const raw = Math.round((CHEER_MAX * sum) / (2 * CHEER_RING));
  return Math.max(CHEER_FLOOR, Math.min(CHEER_MAX, raw));
}

export function cheerTier(value: number): CheerTier {
  return value >= CHEER_ROARING ? 'roaring' : value >= CHEER_WARM ? 'warm' : 'calm';
}

/** A tavern state with one more mark in its ring (only the `cheer` field changes). */
export function noteCheer<T extends { cheer?: CheerMark[] }>(t: T, mark: CheerMark): T {
  return { ...t, cheer: pushCheer(t.cheer, mark) };
}

/** The gauge's words (the Menu panel row and the night card line). */
export function cheerText(value: number): string {
  const tier = cheerTier(value);
  const word = tier === 'roaring' ? 'the room is roaring' : tier === 'warm' ? 'the room is warm' : 'the room is calm';
  return `House cheer ${value} / ${CHEER_MAX}: ${word}.`;
}

/** The night card line: how the cheer stood when the night ended. Positive only (a calm house gets a tip, never a blame). */
export function nightCheerLine(value: number): string {
  const tier = cheerTier(value);
  if (tier === 'roaring') return `House cheer ended at ${value}: the whole room was roaring.`;
  if (tier === 'warm') return `House cheer ended at ${value}: a warm night. Perfect pours and comfy seats lift it higher.`;
  return `House cheer rested at ${value}: quick service and perfect pours warm the room up.`;
}
