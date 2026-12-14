// Emotes (step 9g-1): a short animation the avatar plays (wave, dance, laugh, cheer, sleep). Pure rules: the clock is passed in.
// An emote is transient (never saved); walking, sitting or starting another emote ends it. The poses are drawn by the client
// (render/emoteAnim.ts emotePose).

import { EMOTE_MS } from './config.ts';

export type EmoteKind = 'wave' | 'dance' | 'laugh' | 'cheer' | 'sleep';
export const EMOTE_KINDS: readonly EmoteKind[] = ['wave', 'dance', 'laugh', 'cheer', 'sleep'];

/** The emote now playing: the kind and the time (ms, the game clock) it ends. */
export interface ActiveEmote {
  kind: EmoteKind;
  untilMs: number;
}

export const EMOTE_LABELS: Record<EmoteKind, string> = { wave: 'Wave', dance: 'Dance', laugh: 'Laugh', cheer: 'Cheer', sleep: 'Sleep' };

/**
 * EMOTES 3D (4 Dec): every emote id. The first five are EMOTE_KINDS (the 2D game and the API keep them); new ids are only ever APPENDED.
 * 'dance' is dance 1 (hip sway); dance2 hands up, dance3 twirl, dance4 disco point; kiss = blow a kiss; jump = a star jump.
 * D8 (14 Dec): bow, toast, yawn, point, floorsit (sit down on the ground until you walk), shrug. The live server only takes ids it knows.
 */
export type EmoteId = EmoteKind | 'dance2' | 'dance3' | 'dance4' | 'kiss' | 'jump' | 'bow' | 'toast' | 'yawn' | 'point' | 'floorsit' | 'shrug';
export const EMOTE_IDS: readonly EmoteId[] = [...EMOTE_KINDS, 'dance2', 'dance3', 'dance4', 'kiss', 'jump', 'bow', 'toast', 'yawn', 'point', 'floorsit', 'shrug'];
/** The four dances in wheel order (the Dance disc cycles through them). */
export const DANCE_IDS = ['dance', 'dance2', 'dance3', 'dance4'] as const satisfies readonly EmoteId[];
export type DanceId = (typeof DANCE_IDS)[number];
export const EMOTE_ID_LABELS: Record<EmoteId, string> = { ...EMOTE_LABELS, dance: 'Hip sway', dance2: 'Hands up', dance3: 'Twirl', dance4: 'Disco point', kiss: 'Blow kiss', jump: 'Jump', bow: 'Bow', toast: 'Toast', yawn: 'Yawn', point: 'Point', floorsit: 'Sit down', shrug: 'Shrug' };

export function isEmoteId(v: unknown): v is EmoteId {
  return typeof v === 'string' && (EMOTE_IDS as readonly string[]).includes(v);
}

export function isDance(v: unknown): v is DanceId {
  return typeof v === 'string' && (DANCE_IDS as readonly string[]).includes(v);
}

/** The dance the Dance disc plays next: the one after the dance now playing, else the last one picked. */
export function danceAfter(playing: EmoteId | null, last: DanceId): DanceId {
  if (!isDance(playing)) return last;
  return DANCE_IDS[(DANCE_IDS.indexOf(playing) + 1) % DANCE_IDS.length]!;
}

export function isEmoteKind(v: unknown): v is EmoteKind {
  return typeof v === 'string' && (EMOTE_KINDS as readonly string[]).includes(v);
}

/** Starts an emote at `nowMs`; null for an unknown kind. */
export function startEmote(kind: string, nowMs: number): ActiveEmote | null {
  return isEmoteKind(kind) ? { kind, untilMs: nowMs + EMOTE_MS[kind] } : null;
}

/** The emote if it is still playing at `nowMs`, else null. */
export function emoteAt(e: ActiveEmote | null, nowMs: number): ActiveEmote | null {
  return e && nowMs < e.untilMs ? e : null;
}

/** An avatar that moves or sits stops emoting (state is the avatar's state). */
export function emoteAllowed(state: 'idle' | 'walk' | 'sit' | 'lie'): boolean {
  return state === 'idle';
}

/** After a state change: keep the emote only while the avatar stands still. */
export function emoteAfterState(e: ActiveEmote | null, state: 'idle' | 'walk' | 'sit' | 'lie'): ActiveEmote | null {
  return emoteAllowed(state) ? e : null;
}
