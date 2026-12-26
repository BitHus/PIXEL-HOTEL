// NEAR CUE: small makers for the things of a place (nearCue.ts Cue). Points come in world px as the rules give them (U px = one cell).
import type { Point, Rect } from '@pixel-hotel/shared';
import type { Cue, CueAct } from './nearCue.ts';

const U = 32;
/** The ring where you stand, and the ring round a pair of feet. */
export const SPOT_R = 0.4;
export const FEET_R = 0.36;
/** Over the head of a standing doll (cells). */
export const HEAD_TOP = 1.72;

/** A person: the ring round the feet, the bubble over the head. */
export const personCue = (id: string, at: Point, act: CueAct = 'talk', more: Partial<Cue> = {}): Cue => ({
  id, x: at.x / U, z: at.y / U, hw: FEET_R, hd: FEET_R, top: HEAD_TOP, act,
  body: { x: at.x / U, z: at.y / U, hw: 0.3, hd: 0.3, h: HEAD_TOP }, ...more,
});

/** Something you use from its front: the ring where you will stand, the bubble over the thing itself. */
export const frontCue = (id: string, front: Point, over: Point, top: number, act: CueAct, body?: Rect, more: Partial<Cue> = {}): Cue => ({
  id, x: front.x / U, z: front.y / U, hw: SPOT_R, hd: SPOT_R, top, over: { x: over.x / U, z: over.y / U }, act,
  ...(body ? { body: { x: (body.x + body.w / 2) / U, z: (body.y + body.h / 2) / U, hw: body.w / 2 / U, hd: body.h / 2 / U, h: top } } : {}), ...more,
});

/** Something you walk up to from any side: the ring round it (cells). */
export const thingCue = (id: string, x: number, z: number, r: number, top: number, act: CueAct, more: Partial<Cue> = {}): Cue => ({ id, x, z, hw: r, hd: r, top, act, ...more });
