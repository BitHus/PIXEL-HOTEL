// IDEAS B5 THEY NOTICE (coder 19 Dec): a regular sitting down in your tavern while you are there remarks ONCE on a rare-or-better piece
// you wear (hat first, then the rest in WORN_FIELDS order; the rarest piece wins; never a start piece such as the tunic). Kept in Player.seen as 'worn_noted:<regular>:<piece>'
// (no SAVE bump, like B13 'keepsake_sat:<id>'). Pure, no rng: the visit count picks the line. Words only: no money, no renown, no counter.
// Owner 7 Dec 'rare things must look rare' + the show-off loop: the people who know you see what you found.
import data from '../data/regularRemarks.json';
import { getClothing, STARTER_WARDROBE } from './clothing.ts';
import { REGULAR_REMARK_MIN_VISITS } from './config.ts';
import type { Regular } from './regulars.ts';
import { addSeen } from './seen.ts';
import type { AvatarLook } from './avatar.ts';
import type { Rank, SeenMap } from './types.ts';
import { type WornFields, wornClothing } from './wardrobe.ts';

type RemarkRank = Exclude<Rank, 'common'>;
const LINES = (data as unknown as { worn: Record<RemarkRank, string[]> }).worn;
const RANK_ORDER: Readonly<Record<Rank, number>> = { common: 0, rare: 1, ultra_rare: 2, legendary: 3 };

export function wornNotedKey(regularId: string, pieceId: string): string {
  return `worn_noted:${regularId}:${pieceId}`;
}

/** The worn pieces this regular has not remarked on yet, rare or better, rarest first (ties keep the worn order: hat first). */
export function remarkablePieces(regularId: string, look: Pick<AvatarLook, 'top' | 'bottoms'> & Partial<Pick<AvatarLook, WornFields>>, seen: SeenMap): { id: string; name: string; rank: RemarkRank }[] {
  const worn = wornClothing(look);
  const order = [...worn.filter((id) => id === look.hat), ...worn.filter((id) => id !== look.hat)];
  const out: { id: string; name: string; rank: RemarkRank }[] = [];
  for (const id of order) {
    const c = getClothing(id);
    if (!c || c.rank === 'common' || STARTER_WARDROBE.includes(id) || seen[wornNotedKey(regularId, id)] || out.some((o) => o.id === id)) continue;
    out.push({ id, name: c.name, rank: c.rank });
  }
  return out.sort((a, b) => RANK_ORDER[b.rank] - RANK_ORDER[a.rank]);
}

/**
 * The remark a regular makes on sitting down, or null: only from REGULAR_REMARK_MIN_VISITS visits on (they know you), one piece per
 * visit, each piece once per regular ever. Returns the new seen map with the piece marked.
 */
export function wornRemark(r: Pick<Regular, 'id'>, look: Pick<AvatarLook, 'top' | 'bottoms'> & Partial<Pick<AvatarLook, WornFields>>, seen: SeenMap, visits: number, at: number): { text: string; seen: SeenMap } | null {
  if (visits < REGULAR_REMARK_MIN_VISITS) return null;
  const piece = remarkablePieces(r.id, look, seen)[0];
  if (!piece) return null;
  const lines = LINES[piece.rank] ?? [];
  if (lines.length === 0) return null;
  return { text: fillPiece(lines[Math.abs(Math.floor(visits)) % lines.length]!, piece.name), seen: addSeen(seen, wornNotedKey(r.id, piece.id), 1, at) };
}

/** Puts the piece's name in a line; 'a {piece}' becomes 'an' before a vowel ('an Ember robe'). */
export function fillPiece(line: string, name: string): string {
  const vowel = /^[aeiou]/i.test(name);
  return line.replace(/\b([Aa]) \{piece\}/g, (_m, a: string) => `${a}${vowel ? 'n' : ''} ${name}`).replace(/\{piece\}/g, name);
}
