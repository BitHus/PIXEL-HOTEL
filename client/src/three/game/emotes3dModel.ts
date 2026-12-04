// EMOTES IN 3D, the pure part (no DOM, no three.js): the wheel layout, which avatar gesture and face an emote plays, the phrase data, the
// bubble time and which guests answer. The rules for the emotes themselves (kinds, durations) are shared/src/emotes.ts.
import { EMOTE_ID_LABELS, readingMs, type EmoteId } from '@pixel-hotel/shared';
import type { Gesture, Mood } from '../people/pose3d.ts';
import PHRASE_DATA from './phrases3d.json';

export interface Phrase {
  id: string;
  text: string;
  gesture: Gesture | null;
}
/** Short original friendly lines (client data, game/phrases3d.json). */
export const PHRASES: readonly Phrase[] = PHRASE_DATA as Phrase[];

/** The emotes the wheel offers (all free): ONE Dance disc stands for the four dances (each tap while dancing plays the next one). */
export const WHEEL_EMOTES: readonly EmoteId[] = ['wave', 'dance', 'laugh', 'cheer', 'kiss', 'jump', 'sleep'];
export function wheelEmotes(): readonly EmoteId[] {
  return WHEEL_EMOTES;
}

export function emoteLabel(k: EmoteId): string {
  return EMOTE_ID_LABELS[k];
}

/** The wheel caption: the Dance disc names the dance its next tap plays ("Dance 2"), the rest their label. */
export function wheelCaption(k: EmoteId, nextDance: number): string {
  return k === 'dance' ? `Dance ${nextDance}` : emoteLabel(k);
}

/**
 * What the 3D figure plays for an emote. Before 4 Dec dance AND laugh borrowed the 'cheer' gesture (arms up and hop), so they looked
 * the same; now every emote has its own motion (people/emotePoses.ts) and only cheer is the cheer.
 */
export function emoteLook(k: EmoteId): { gesture: Gesture | null; mood: Mood } {
  switch (k) {
    case 'wave':
      return { gesture: 'wave', mood: 'happy' };
    case 'cheer':
      return { gesture: 'cheer', mood: 'happy' };
    case 'laugh':
      return { gesture: 'laugh', mood: 'happy' };
    case 'dance':
      return { gesture: 'dance1', mood: 'happy' };
    case 'dance2':
      return { gesture: 'dance2', mood: 'happy' };
    case 'dance3':
      return { gesture: 'dance3', mood: 'happy' };
    case 'dance4':
      return { gesture: 'dance4', mood: 'happy' };
    case 'kiss':
      return { gesture: 'kiss', mood: 'happy' };
    case 'jump':
      return { gesture: 'jump', mood: 'happy' };
    case 'sleep':
      return { gesture: null, mood: 'sleep' };
  }
}

/** A short puff over the head for an emote (laugh "Ha ha!", kiss "Mwah!"), or null. */
export function emotePuff(k: EmoteId): string | null {
  return k === 'laugh' ? 'Ha ha!' : k === 'kiss' ? 'Mwah!' : null;
}

/** `n` points on a ring (offsets from the centre, px), the first at the top, then clockwise. */
export function ringLayout(n: number, radius: number, startDeg = -90): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((startDeg + (360 * i) / Math.max(1, n)) * Math.PI) / 180;
    out.push({ x: Math.round(Math.cos(a) * radius), y: Math.round(Math.sin(a) * radius) });
  }
  return out;
}

/** How long a phrase bubble stays (ms): the reading pace of the text. */
export function bubbleMs(text: string): number {
  return readingMs(text);
}

/**
 * How many of the `nearby` guests answer a cheer or a phrase with a small cheer or wave: 1 in a quiet moment (maybe none), up to 3 during
 * a tavern night. `rng` in [0, 1) is passed in. Never more than there are guests.
 */
export function reactors(nearby: number, night: boolean, rng: () => number): number {
  if (nearby <= 0) return 0;
  const want = night ? 1 + Math.floor(rng() * 3) : rng() < 0.6 ? 1 : 0;
  return Math.min(nearby, want);
}
