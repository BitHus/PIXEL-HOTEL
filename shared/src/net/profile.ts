// PLAYER CARD (F8, docs/PLAN-NEXT-8DEC.md job 4): the small PUBLIC profile another player sees when they tap an avatar in a shared
// space. Built by the server from the stored cloud save by a WHITELIST: the public name, the look (the live one when given), the renown
// rank, up to PROFILE_ACHIEVEMENTS_MAX derived achievements and whether the suite is open for a visit. Never the username, the
// character's display name, the tavern name, gems, gold, items, inventory, ledger or anything else of the save. No free-text bio (v1).
// RB11: plus the ONE treasure the player picked (an id checked against block data and the save: treasure.ts), never the bag itself.
// Achievements are structured data (no text from the save); the client words them with achievementText. Pure.

import type { AvatarLook } from '../avatar.ts';
import { bigCatchLanded } from '../bigCatch.ts';
import { bookTotal } from '../book.ts';
import { getClothing, SLOT_FIELD } from '../clothing.ts';
import { FISH_TYPES } from '../fish.ts';
import { allFishRecords } from '../fishWeight.ts';
import type { GameState } from '../gameState.ts';
import { rankInfo, renownRankOf, RENOWN_NO_RANK_NAME, RENOWN_RANKS } from '../renown.ts';
import { bestTitle, titleById } from '../titles.ts';
import { cardTreasure, isTreasureId } from '../treasure.ts';
import type { Rank } from '../types.ts';
import { parseLook } from './live.ts';

/** Achievements shown on a card at most. */
export const PROFILE_ACHIEVEMENTS_MAX = 3;
/** Profile requests per account per minute (the server drops the rest with error 'busy'). */
export const LIVE_PROFILES_PER_MIN = 20;
/** The server keeps a built profile this long per account (a save changes at most this late on a card). */
export const PROFILE_CACHE_MS = 30_000;

export type ProfileAchievement =
  | { kind: 'book'; percent: number }
  | { kind: 'mine'; depth: number }
  | { kind: 'catch'; fish: string; cm: number }
  | { kind: 'daily'; clears: number }
  | { kind: 'king' }
  // L2e S3 THE BIG CATCH: landings of the Old One this player took part in (bigCatch.ts bigCatchLanded). Older clients skip the kind.
  | { kind: 'oldone'; times: number };

export interface PublicProfile {
  /** The claimed public name (never the username). */
  name: string;
  look: AvatarLook;
  /** Renown rank 0 (none yet) .. 6; the title comes from renown.json (rankTitle). */
  renownRank: number;
  achievements: ProfileAchievement[];
  /** True = the owner's suite is open for this viewer (Visit room works). */
  room: boolean;
  /** D24: the best earned title id (shared/data/titles.json, derived from the save: titles.ts bestTitle); missing = none yet. */
  title?: string;
  /** RB11 SHOW THE TREASURE: the one treasure the player picked (treasure.ts cardTreasure: a jewel, the Sevenfold or a legendary block the
   *  save still holds); missing = none. Looks only, never a ranking (the client owns the bag). Older clients drop the key. */
  treasure?: string;
}

/** One worn piece for the card: slot, id, name and rank (from clothing.json, never from the save). Hair draws nothing in 3D: left out. */
export interface WornPiece {
  slot: 'hat' | 'outer' | 'top' | 'bottoms' | 'back' | 'hand' | 'face' | 'shoes';
  id: string;
  name: string;
  rank: Rank;
}

export function wornPieces(look: AvatarLook): WornPiece[] {
  const out: WornPiece[] = [];
  for (const slot of ['hat', 'back', 'outer', 'top', 'bottoms', 'hand', 'face', 'shoes'] as const) {
    const id = look[SLOT_FIELD[slot]];
    const c = id ? getClothing(id) : undefined;
    if (c && c.slot === slot) out.push({ slot, id: c.id, name: c.name, rank: c.rank });
  }
  return out;
}

export const rankTitle = (renownRank: number): string => (renownRank > 0 ? (rankInfo(renownRank)?.name ?? RENOWN_NO_RANK_NAME) : RENOWN_NO_RANK_NAME);

const FISH_IDS: ReadonlySet<string> = new Set<string>(FISH_TYPES.map((f) => f.id));

/** Derived achievements, most telling first (Book, depth, catch, Today's Crypt, the Bone King), at most PROFILE_ACHIEVEMENTS_MAX. */
export function profileAchievements(state: GameState): ProfileAchievement[] {
  const p = state.player;
  const out: ProfileAchievement[] = [];
  const oldOne = bigCatchLanded(state);
  if (oldOne > 0) out.push({ kind: 'oldone', times: Math.min(oldOne, 1_000_000) });
  const book = bookTotal(p.seen ?? {}, p.splicesFound ?? []).percent;
  if (book >= 1) out.push({ kind: 'book', percent: book });
  if (Number.isInteger(p.mineDeepest) && p.mineDeepest >= 2) out.push({ kind: 'mine', depth: Math.min(p.mineDeepest, 99) });
  let best: { fish: string; cm: number } | null = null;
  for (const [fish, r] of Object.entries(allFishRecords(p))) {
    if (FISH_IDS.has(fish) && Number.isFinite(r?.cm) && r.cm > 0 && (!best || r.cm > best.cm)) best = { fish, cm: Math.round(r.cm) };
  }
  if (best) out.push({ kind: 'catch', ...best });
  const clears = p.dailyCrypt?.clears ?? 0;
  if (Number.isInteger(clears) && clears >= 1) out.push({ kind: 'daily', clears });
  if (p.seen?.['enemy:bone_king']) out.push({ kind: 'king' });
  return out.slice(0, PROFILE_ACHIEVEMENTS_MAX);
}

/**
 * The public profile. `state` = the stored save (null = no cloud save yet: name, look and nothing else); `liveLook` = the look the
 * member joined the space with (wins: it is what everyone already sees); `room` = the suite is open for this viewer.
 */
export function buildPublicProfile(publicName: string, state: GameState | null, liveLook: AvatarLook | null, room: boolean): PublicProfile | null {
  const look = parseLook(liveLook) ?? parseLook(state?.look);
  if (!look) return null;
  const renown = state?.tavern?.renown;
  const title = state ? bestTitle(state) : null;
  const treasure = state ? cardTreasure(state) : null;
  return {
    name: publicName,
    look,
    renownRank: typeof renown === 'number' && Number.isFinite(renown) ? renownRankOf(renown) : 0,
    achievements: state ? profileAchievements(state) : [],
    room,
    ...(title ? { title: title.id } : {}),
    ...(treasure ? { treasure } : {}),
  };
}

export function achievementText(a: ProfileAchievement): string {
  switch (a.kind) {
    case 'book':
      return `Book ${a.percent}% found`;
    case 'mine':
      return `Mine depth ${a.depth} reached`;
    case 'catch':
      return `Best catch: ${FISH_TYPES.find((f) => f.id === a.fish)?.name ?? 'a fish'}, ${a.cm} cm`;
    case 'daily':
      return a.clears === 1 ? "Cleared Today's Crypt" : `Cleared Today's Crypt ${a.clears} times`;
    case 'king':
      return 'Faced the Bone King';
    case 'oldone':
      return a.times === 1 ? 'Helped land the Old One' : `Helped land the Old One ${a.times} times`;
  }
}

// ---------- validation (the client reads a server profile through this) ----------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
/** The server's public name rule (rooms.ts cleanPublicName): letters (any script), digits, spaces; 16 at most, a little slack. */
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} ]{0,23}$/u;
const RANK_MAX = RENOWN_RANKS.reduce((m, r) => Math.max(m, r.rank), 0);

function parseAchievement(v: unknown): ProfileAchievement | null {
  if (!isObj(v)) return null;
  switch (v.kind) {
    case 'book':
      return isInt(v.percent, 1, 100) ? { kind: 'book', percent: v.percent } : null;
    case 'mine':
      return isInt(v.depth, 2, 99) ? { kind: 'mine', depth: v.depth } : null;
    case 'catch':
      return typeof v.fish === 'string' && FISH_IDS.has(v.fish) && isInt(v.cm, 1, 10_000) ? { kind: 'catch', fish: v.fish, cm: v.cm } : null;
    case 'daily':
      return isInt(v.clears, 1, 1_000_000) ? { kind: 'daily', clears: v.clears } : null;
    case 'king':
      return { kind: 'king' };
    case 'oldone':
      return isInt(v.times, 1, 1_000_000) ? { kind: 'oldone', times: v.times } : null;
    default:
      return null;
  }
}

/** A clean copy of a profile (extra keys dropped, bad achievements skipped), or null. */
export function parsePublicProfile(v: unknown): PublicProfile | null {
  if (!isObj(v) || typeof v.name !== 'string' || !NAME.test(v.name)) return null;
  const look = parseLook(v.look);
  if (!look || !isInt(v.renownRank, 0, RANK_MAX) || typeof v.room !== 'boolean') return null;
  const list = Array.isArray(v.achievements) ? v.achievements.slice(0, PROFILE_ACHIEVEMENTS_MAX) : [];
  const achievements = list.map(parseAchievement).filter((a): a is ProfileAchievement => a !== null);
  // D24: an unknown title id (an older or newer data file) is dropped; the card simply shows none.
  const title = typeof v.title === 'string' && titleById(v.title) ? v.title : undefined;
  // RB11: an id that is no treasure of this build is dropped (the card simply shows none).
  const treasure = isTreasureId(v.treasure) ? v.treasure : undefined;
  return { name: v.name, look, renownRank: v.renownRank, achievements, room: v.room, ...(title ? { title } : {}), ...(treasure ? { treasure } : {}) };
}
