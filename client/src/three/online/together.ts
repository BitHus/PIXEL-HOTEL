// D8 S1 EMOTES TOGETHER (client only, no server change): two players who stand close, face each other and play the same emote get a
// small moment: a gold puff between them and, for yourself, a line ("High five with Mira!"). Read from the drawn figures (their yaw and
// the gesture they play), so it needs nothing beyond what presence already shows. Pure maths + one tiny memory; no three.js here.
import { EMOTE_ID_LABELS, EMOTE_IDS, type EmoteId, type Point } from '@pixel-hotel/shared';
import { emoteLook } from '../game/emotes3dModel.ts';
import type { Gesture } from '../people/pose3d.ts';

/** PROPOSAL: at most this far apart (world px, two cells), looking within this much of each other (cos); one per pair per cooldown (ms). */
export const TOGETHER_MAX_PX = 64;
export const TOGETHER_FACING_COS = 0.6;
export const TOGETHER_COOLDOWN_MS = 8000;
/** A wave becomes a high five: both arms go up this long (ms). */
export const HIGH_FIVE_MS = 900;

/** The own id in a pair (no live sid is negative). */
export const SELF = -1;

export interface Meeter {
  id: number;
  name: string;
  pos: Point;
  /** The figure's yaw (rad): it looks along (sin, cos) in world px. */
  yaw: number;
  /** The gesture it plays now (null = none). */
  gesture: Gesture | null;
  walking: boolean;
}

/** The emote a gesture belongs to (sleep has none and never counts). */
export function emoteOfGesture(g: Gesture | null): EmoteId | null {
  return g === null ? null : (EMOTE_IDS.find((k) => emoteLook(k).gesture === g) ?? null);
}

const looksAt = (a: Meeter, b: Meeter, d: number): boolean => (Math.sin(a.yaw) * (b.pos.x - a.pos.x) + Math.cos(a.yaw) * (b.pos.y - a.pos.y)) / d >= TOGETHER_FACING_COS;

/** The emote two figures play together now, or null: the same one, both standing, close, facing each other. */
export function togetherEmote(a: Meeter, b: Meeter): EmoteId | null {
  if (a.walking || b.walking || a.gesture !== b.gesture) return null;
  const k = emoteOfGesture(a.gesture);
  if (!k) return null;
  const d = Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y);
  return d > 0 && d <= TOGETHER_MAX_PX && looksAt(a, b, d) && looksAt(b, a, d) ? k : null;
}

export function togetherLine(k: EmoteId, other: string): string {
  if (k === 'wave') return `High five with ${other}!`;
  if (k === 'toast' || k === 'cheer') return `Cheers with ${other}!`;
  return `You and ${other}: ${EMOTE_ID_LABELS[k]} together!`;
}

export interface Meeting {
  a: Meeter;
  b: Meeter;
  emote: EmoteId;
}

/** Each meeting once: when it starts, and again only after it ended and the pair's cooldown passed. */
export function createTogether() {
  const on = new Set<string>();
  const last = new Map<string, number>();
  return {
    /** `people` = the own figure (id SELF) and the drawn others; returns the meetings that start now. */
    step(people: readonly Meeter[], now: number): Meeting[] {
      const out: Meeting[] = [];
      const still = new Set<string>();
      for (let i = 0; i < people.length; i++) {
        const a = people[i]!;
        if (!emoteOfGesture(a.gesture)) continue;
        for (let j = i + 1; j < people.length; j++) {
          const b = people[j]!;
          const emote = togetherEmote(a, b);
          if (!emote) continue;
          const key = `${a.id}:${b.id}`;
          still.add(key);
          if (on.has(key) || now - (last.get(key) ?? -Infinity) < TOGETHER_COOLDOWN_MS) continue;
          last.set(key, now);
          out.push({ a, b, emote });
        }
      }
      on.clear();
      for (const k of still) on.add(k);
      return out;
    },
  };
}
