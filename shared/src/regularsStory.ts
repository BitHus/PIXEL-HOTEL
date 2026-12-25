// RG2 REGULARS REFRESH + F5-1 THE USUAL (docs/ROADMAP.md RG2, F5-1; RESEARCH-FIVE-9DEC.md 1). Pure: time is passed in, no rng here.
//
// Every regular (data/regulars.json) now has: their OWN LOOK in today's clothes (regularLook), FRIENDSHIP (hearts 0..5, from Player.seen:
// visits 'regular:<id>' + requests served 'regular_req:<id>' x REGULAR_REQUEST_POINTS + usuals poured right 'regular_usual:<id>'), a STORY of
// five steps (one per heart; told out loud the next time they come in or leave, 'regular_story:<id>' counts the steps told), a FAVOURITE SEAT
// (taken when free), now and then a REQUEST (asks[], in order; on the menu = they order it, else they ask for it), THE USUAL (from
// REGULAR_USUAL_HEARTS: the order is a riddle with no clue and no ticket; a right pick = a warm line + a friendship point, a wrong pick = a laugh
// and the ticket shows; never a tip, nothing lost) and a KEEPSAKE when the last story step is told (one bound furniture piece through the
// ledger, reason 'keepsake'; given = Player.seen has its id). NO money anywhere: the house-bonus cap is untouched. No SAVE bump (Player.seen keys).

import data from '../data/regulars.json';
import type { AvatarLook } from './avatar.ts';
import { EVENING_WISH_POINTS, REGULAR_HEART_STEPS, REGULAR_REQUEST_EVERY, REGULAR_REQUEST_POINTS, REGULAR_USUAL_HEARTS } from './config.ts';
import type { GameState } from './gameState.ts';
import { guestLook } from './guestLook.ts';
import { menuFamily } from './houseBonus.ts';
import { applyChange } from './ledger.ts';
import { PALETTE_NAMES, type PaletteName } from './palette.ts';
import { regularVisits, type Regular } from './regulars.ts';
import type { Riddle } from './riddle.ts';
import { addSeen } from './seen.ts';
import type { MaterialId, SeenMap } from './types.ts';

/** A regular's own clothes (colours by palette name; pieces are clothing.json ids). */
export interface RegularLookData {
  skin: PaletteName;
  top: string;
  shirt: PaletteName;
  bottoms: string;
  legs: PaletteName;
  shoes: PaletteName;
  hat?: string;
  outer?: string;
  back?: string;
  hand?: string;
  face?: string;
  shoesStyle?: string;
}

interface Talk {
  usual: { ask: string[]; right: string[]; wrong: string[] };
  request: { ask: string[]; order: string[]; thanks: string[] };
}
const TALK = data as unknown as Talk;

export const HEARTS_MAX = REGULAR_HEART_STEPS.length;

export const requestKey = (id: string): string => `regular_req:${id}`;
export const usualKey = (id: string): string => `regular_usual:${id}`;
export const storyKey = (id: string): string => `regular_story:${id}`;
/** GUEST OF THE EVENING (eveningGuest.ts): count = wishes handed to this regular. */
export const eveningKey = (id: string): string => `regular_evening:${id}`;

const count = (seen: SeenMap, key: string): number => seen[key]?.count ?? 0;
const pick = (list: readonly string[], n: number): string => list[Math.abs(Math.floor(n)) % Math.max(1, list.length)] ?? '';
const idx = (name: PaletteName): number => Math.max(0, PALETTE_NAMES.indexOf(name));

/** The regular's look: their own clothes when the data has them, else the old seeded look. */
export function regularLook(r: Pick<Regular, 'look' | 'lookSeed'>): AvatarLook {
  const l = r.look;
  if (!l) return guestLook(r.lookSeed);
  const base = guestLook(r.lookSeed); // hair colour + style stay seeded (3D draws no hair; the 2D doll still needs them)
  const out: AvatarLook = { skin: idx(l.skin), hair: base.hair, hairStyle: base.hairStyle, top: l.top, shirt: idx(l.shirt), bottoms: l.bottoms, legs: idx(l.legs), shoes: idx(l.shoes) };
  for (const k of ['hat', 'outer', 'back', 'hand', 'face', 'shoesStyle'] as const) if (l[k]) out[k] = l[k];
  return out;
}

/** Friendship points: visits + requests served x REGULAR_REQUEST_POINTS + usuals poured right + evening wishes x EVENING_WISH_POINTS. */
export function friendPoints(seen: SeenMap, id: string): number {
  return regularVisits(seen, id) + count(seen, requestKey(id)) * REGULAR_REQUEST_POINTS + count(seen, usualKey(id)) + count(seen, eveningKey(id)) * EVENING_WISH_POINTS;
}

/** Hearts (0..HEARTS_MAX) for a number of points. */
export function heartsFor(points: number): number {
  return REGULAR_HEART_STEPS.filter((s) => points >= s).length;
}

export function regularHearts(seen: SeenMap, id: string): number {
  return heartsFor(friendPoints(seen, id));
}

/** Points still needed for the next heart (null at full hearts). */
export function pointsToNextHeart(seen: SeenMap, id: string): number | null {
  const p = friendPoints(seen, id);
  const next = REGULAR_HEART_STEPS.find((s) => p < s);
  return next === undefined ? null : next - p;
}

/** Story steps told so far (never more than the story has). */
export function storyTold(seen: SeenMap, r: Regular): number {
  return Math.min(count(seen, storyKey(r.id)), r.story?.length ?? 0);
}

/** True once the keepsake went into the bag (the ledger wrote its id into Player.seen). */
export function keepsakeGiven(seen: SeenMap, r: Regular): boolean {
  return !!r.keepsake && seen[r.keepsake] !== undefined;
}

/**
 * The next story step, if one is due (hearts ahead of the steps told): the line is said, the step is counted, and the LAST step gives the
 * keepsake (ledger 'keepsake', once). Null = nothing to tell now.
 */
export function tellStory(state: GameState, r: Regular, at: number): { state: GameState; text: string; step: number; keepsake: string | null } | null {
  const story = r.story ?? [];
  const seen = state.player.seen;
  const told = storyTold(seen, r);
  if (told >= story.length || told >= regularHearts(seen, r.id)) return null;
  let s: GameState = { ...state, player: { ...state.player, seen: addSeen(seen, storyKey(r.id), 1, at) } };
  let keepsake: string | null = null;
  if (told + 1 === story.length && r.keepsake && !keepsakeGiven(s.player.seen, r)) {
    const given = applyChange(s, { reason: 'keepsake', addFurniture: [r.keepsake], note: `keepsake ${r.id}` }, at);
    if (given) {
      s = given;
      keepsake = r.keepsake;
    }
  }
  return { state: s, text: story[told]!, step: told + 1, keepsake };
}

/** The request the regular has now (from the first heart, asks in order), or null (none left, or not friends yet). */
export function openRequest(seen: SeenMap, r: Regular): MaterialId | null {
  const asks = r.asks ?? [];
  const done = count(seen, requestKey(r.id));
  if (done >= asks.length || regularHearts(seen, r.id) < 1) return null;
  return asks[done] as MaterialId;
}

/** "Now and then": the open request comes up on every REGULAR_REQUEST_EVERY-th visit. */
export function requestDue(seen: SeenMap, r: Regular): MaterialId | null {
  const item = openRequest(seen, r);
  return item && regularVisits(seen, r.id) % REGULAR_REQUEST_EVERY === 0 ? item : null;
}

/** A request served (guests.ts deliverOrder): one more in Player.seen. */
export function noteRequestServed(seen: SeenMap, id: string, at: number): SeenMap {
  return addSeen(seen, requestKey(id), 1, at);
}

/** A usual poured right (riddleGuess.ts): one friendship point. */
export function noteUsualRight(seen: SeenMap, id: string, at: number): SeenMap {
  return addSeen(seen, usualKey(id), 1, at);
}

/** True when the regular orders their favourite as "the usual" (no ticket). */
export function usualDue(seen: SeenMap, r: Regular): boolean {
  return regularHearts(seen, r.id) >= REGULAR_USUAL_HEARTS;
}

/** True once the player poured this regular's usual right at least once (the Book then writes it down). */
export function usualKnown(seen: SeenMap, id: string): boolean {
  return count(seen, usualKey(id)) > 0;
}

/** The riddle that carries "the usual": no clues, the ask line, the favourite as the answer. */
export function usualRiddle(r: Regular, answer: MaterialId, seat: number, n: number): Riddle {
  return { clues: [], text: pick(TALK.usual.ask, n), answer, seat, usual: r.id };
}

/** True when a pick counts as the usual (any tier of the same drink or dish). */
export function usualHit(answer: string, picked: string): boolean {
  return menuFamily(answer) === menuFamily(picked);
}

/** What the regular says after the pick: warm when right, a laugh when wrong. */
export function usualReply(hit: boolean, n: number): string {
  return pick(hit ? TALK.usual.right : TALK.usual.wrong, n);
}

const nameFill = (line: string, itemName: string): string => line.replace('{item}', itemName.charAt(0).toLowerCase() + itemName.slice(1));

/** The words of a request: asked on arrival ('ask'), said when they order it ('order'), thanks when served ('thanks'). */
export function requestLine(moment: 'ask' | 'order' | 'thanks', itemName: string, visits: number): string {
  // Count eligible visits. Using visits directly would always pick the same line from a pair on visits 2, 4, 6.
  const occasion = Math.max(0, Math.floor(visits / REGULAR_REQUEST_EVERY) - 1);
  return nameFill(pick(TALK.request[moment], occasion), itemName);
}

/** Slice A: where the makings of an asked item come from, in the regular's data (askHints), or null. */
export function askHint(r: { askHints?: Record<string, string> }, item: string): string | null {
  return r.askHints?.[item] ?? null;
}

/** Their favourite seat among the free ones (first seat type of their list that is free), or null. */
export function favouriteSeat<S extends { uid: number }>(r: Regular, free: readonly S[], typeOf: (uid: number) => string | undefined): S | null {
  for (const t of r.seats ?? []) {
    const s = free.find((x) => typeOf(x.uid) === t);
    if (s) return s;
  }
  return null;
}

/** The Book's friendship facts of a regular. */
export interface FriendView {
  hearts: number;
  /** Points to the next heart (null = full). */
  toNext: number | null;
  /** The story steps told so far (their words). */
  story: string[];
  storyLength: number;
  /** Their usual once poured right, else null. */
  usual: MaterialId | null;
  request: MaterialId | null;
  seatName: string | null;
  keepsake: string | null;
  keepsakeGiven: boolean;
}

export function friendView(seen: SeenMap, r: Regular): FriendView {
  const told = storyTold(seen, r);
  return {
    hearts: regularHearts(seen, r.id),
    toNext: pointsToNextHeart(seen, r.id),
    story: (r.story ?? []).slice(0, told),
    storyLength: r.story?.length ?? 0,
    usual: usualKnown(seen, r.id) ? (r.favourite as MaterialId) : null,
    request: openRequest(seen, r),
    seatName: r.seatName ?? null,
    keepsake: r.keepsake ?? null,
    keepsakeGiven: keepsakeGiven(seen, r),
  };
}

