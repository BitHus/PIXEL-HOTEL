// IDEAS B5 THEY NOTICE (coder 19 Dec): a regular sitting down in your tavern while you are there remarks ONCE on a rare-or-better piece
// you wear (hat first, then the rest in WORN_FIELDS order; the rarest piece wins; never a start piece such as the tunic). Kept in Player.seen as 'worn_noted:<regular>:<piece>'
// (no SAVE bump, like B13 'keepsake_sat:<id>'). Pure, no rng: the visit count picks the line. Words only: no money, no renown, no counter.
// Owner 7 Dec 'rare things must look rare' + the show-off loop: the people who know you see what you found.
import data from '../data/regularRemarks.json';
import { getBlockType, isBlockId } from './blockTypes.ts';
import { getClothing, STARTER_WARDROBE } from './clothing.ts';
import { companionOf } from './companion.ts';
import { REGULAR_REMARK_MIN_VISITS } from './config.ts';
import { dogOf } from './dog.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { isJewelBlock } from './jewels.ts';
import { isKeepsake } from './keepsakeIds.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { regularVisits, type Regular } from './regulars.ts';
import { addSeen } from './seen.ts';
import { plaqueView, showKindOf } from './showcase.ts';
import type { AvatarLook } from './avatar.ts';
import type { Room } from './room.ts';
import type { MaterialId, Player, Rank, SeenMap } from './types.ts';
import { type WornFields, wornClothing } from './wardrobe.ts';

type RemarkRank = Exclude<Rank, 'common'>;
const LINES = (data as unknown as { worn: Record<RemarkRank, string[]> }).worn;
const BLOCK_LINES = (data as unknown as { block: Record<RemarkRank, string[]> }).block;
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

// IDEAS B5 second half (coder 19 Dec B): a regular sitting down also notices a rare-or-better BLOCK placed in the tavern room (once per
// regular per block type, 'block_noted:<regular>:<block>'). Only when the worn remark said nothing that sit (one remark per sit).

export function blockNotedKey(regularId: string, blockId: string): string {
  return `block_noted:${regularId}:${blockId}`;
}

/** RB4. The plinth and the same jewel placed as a block share a single B5 memory. */
export function plinthRemark(state: GameState, regularId: string, visits: number, at: number): { state: GameState; text: string } | null {
  if (visits < REGULAR_REMARK_MIN_VISITS) return null;
  for (const item of state.items) {
    if (item.roomId !== state.tavern.roomId || !item.shown || showKindOf(item.typeId) !== 'jewel') continue;
    const id = item.shown.ids[0];
    if (!id || !isJewelBlock(id)) continue;
    const key = blockNotedKey(regularId, id);
    if (state.player.seen[key]) continue;
    const seen = addSeen(state.player.seen, key, 1, at);
    const text = fillPiece(data.plinth[id], getBlockType(id).name);
    return { state: { ...state, player: { ...state.player, seen } }, text };
  }
  return null;
}

/** The block types placed in the room (any level of a stack) this regular has not remarked on yet, rare or better, rarest first, then by id. */
export function remarkableBlocks(regularId: string, room: Pick<Room, 'blocks'>, seen: SeenMap): { id: string; name: string; rank: RemarkRank }[] {
  const ids = new Set<string>();
  for (const stack of Object.values(room.blocks ?? {})) for (const b of stack) ids.add(b.id);
  const out: { id: string; name: string; rank: RemarkRank }[] = [];
  for (const id of [...ids].sort()) {
    if (!isBlockId(id) || seen[blockNotedKey(regularId, id)]) continue;
    const t = getBlockType(id);
    if (t.rank === 'common') continue;
    out.push({ id, name: t.name, rank: t.rank });
  }
  return out.sort((a, b) => RANK_ORDER[b.rank] - RANK_ORDER[a.rank]);
}

/** The block remark a regular makes on sitting down, or null (same visit gate as wornRemark). Returns the new seen map with the block marked. */
export function blockRemark(r: Pick<Regular, 'id'>, room: Pick<Room, 'blocks'>, seen: SeenMap, visits: number, at: number): { text: string; seen: SeenMap } | null {
  if (visits < REGULAR_REMARK_MIN_VISITS) return null;
  const block = remarkableBlocks(r.id, room, seen)[0];
  if (!block) return null;
  const lines = BLOCK_LINES[block.rank] ?? [];
  if (lines.length === 0) return null;
  return { text: fillPiece(lines[Math.abs(Math.floor(visits)) % lines.length]!, block.name), seen: addSeen(seen, blockNotedKey(r.id, block.id), 1, at) };
}

// GUESTS SEE YOUR ROOM (28 Dec; vault 'Onderzoek verzamelen en terugkomen', idea 1): the same for your pet, a filled shelf or Catch Wall and a
// rare-or-better piece of furniture in the tavern. One thing per sit, each thing once per regular ever ('pet_noted:', 'shown_noted:',
// 'furni_noted:' in Player.seen, no SAVE bump). Said LAST (guests.ts): asks, thanks and the older remarks keep their turn. Words only.

export const petNotedKey = (regularId: string, pet: string): string => `pet_noted:${regularId}:${pet}`;
export const shownNotedKey = (regularId: string, id: string): string => `shown_noted:${regularId}:${id}`;
export const furnitureNotedKey = (regularId: string, typeId: string): string => `furni_noted:${regularId}:${typeId}`;

interface RoomRemark {
  key: string;
  text: string;
}

const lineOf = (lines: readonly string[], visits: number): string => lines[Math.abs(Math.floor(visits)) % lines.length]!;
const rankFirst = (a: { id: string; rank: Rank }, b: { id: string; rank: Rank }): number => RANK_ORDER[b.rank] - RANK_ORDER[a.rank] || (a.id < b.id ? -1 : 1);

/** The pets a guest can see in your tavern: the one that follows you, the dog, the cat (they are all there while you are). */
function petRemarks(player: Player, regularId: string, visits: number): RoomRemark[] {
  const out: RoomRemark[] = [];
  const say = (kind: keyof typeof data.pet, id: string, name: string): void => {
    out.push({ key: petNotedKey(regularId, id), text: fillPiece(lineOf(data.pet[kind], visits).replace(/\{pet\}/g, '{piece}'), name) });
  };
  const walking = companionOf(player);
  const dog = dogOf(player);
  if (walking) say('companion', walking, getMaterialType(walking as MaterialId).name);
  if (dog) say('dog', 'dog', dog.name);
  if (player.pet) say('cat', 'cat', player.pet.name);
  return out;
}

/** What the shelves and the Catch Wall in this room show, rarest first (a jewel on its plinth has its own line: plinthRemark). */
function shownRemarks(state: GameState, regularId: string, visits: number): RoomRemark[] {
  const things: { id: string; rank: Rank; text: string }[] = [];
  for (const item of state.items) {
    if (item.roomId !== state.tavern.roomId || !item.shown) continue;
    const kind = showKindOf(item.typeId);
    if (kind === 'fish') {
      const p = plaqueView(state, item);
      if (p) things.push({ id: p.id, rank: p.rank, text: fillPiece(lineOf(data.shown.fish, visits).replace('{cm}', String(p.cm)), p.name) });
    } else if (kind === 'items') {
      for (const id of item.shown.ids) {
        if (!id || !isMaterialId(id)) continue;
        const m = getMaterialType(id);
        things.push({ id, rank: m.rank, text: fillPiece(lineOf(data.shown.items, visits), m.name) });
      }
    }
  }
  return things.sort(rankFirst).map((t) => ({ key: shownNotedKey(regularId, t.id), text: t.text }));
}

/** Rare-or-better furniture in this room, rarest first. Not a showcase (what it holds speaks) and not a regular's own keepsake. */
function furnitureRemarks(state: GameState, regularId: string, visits: number): RoomRemark[] {
  const ids = new Set(state.items.filter((i) => i.roomId === state.tavern.roomId).map((i) => i.typeId));
  return [...ids]
    .map(getFurnitureType)
    .filter((t) => t.rank !== 'common' && (!t.show || t.show === 'tank') && !isKeepsake(t.id))
    .sort(rankFirst)
    .map((t) => ({ key: furnitureNotedKey(regularId, t.id), text: fillPiece(lineOf(data.furniture[t.rank as RemarkRank], visits), t.name) }));
}

/** The remark on your room now, or null: from REGULAR_REMARK_MIN_VISITS visits on; your pet first, then what you show, then the furniture. */
export function roomRemark(state: GameState, r: Pick<Regular, 'id'>, at: number): { state: GameState; text: string } | null {
  const visits = regularVisits(state.player.seen, r.id);
  if (visits < REGULAR_REMARK_MIN_VISITS) return null;
  const { seen } = state.player;
  const fresh = (list: readonly RoomRemark[]): RoomRemark | undefined => list.find((x) => !seen[x.key]);
  const hit = fresh(petRemarks(state.player, r.id, visits)) ?? fresh(shownRemarks(state, r.id, visits)) ?? fresh(furnitureRemarks(state, r.id, visits));
  return hit ? { state: { ...state, player: { ...state.player, seen: addSeen(seen, hit.key, 1, at) } }, text: hit.text } : null;
}
