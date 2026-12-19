// BIG-BEACH-2 slice 2 (19 Dec): the coast walk's quiet end. Pure: where the shore regular stands, his few lines, the lighthouse's
// one calm line, and how far the camera leans east so the lighthouse stays whole on a phone at the walk's end. No rules, rewards,
// shop or save: words and framing only.
import { COAST_LIGHT } from './beachCoast3d.ts';
import { EAST_COAST } from './beachMove.ts';

/** Hobb, the lighthouse keeper, stands on the dry sand by the stepping stones (x, z). */
export const KEEPER_AT = [22.9, 2.05] as const;
/** Where you stand to talk to him (south-west of him, so he turns his face to you and to the camera). */
export const KEEPER_TALK = [22.4, 2.85] as const;
/** Where you stop to look up at the lighthouse: the walk's east end, by the stepping stones. */
export const LIGHT_LOOK = [EAST_COAST.x1 - 0.2, 3.1] as const;

export const KEEPER_NAME = 'Hobb';
export const KEEPER_LINES: readonly string[] = [
  'I trim the wick at dusk, and the boats find their way home.',
  'The gulls know the tide before I do. I just keep the lamp.',
  'Mind the rock pools. That starfish was here before both of us.',
  'On a still night you can hear the tavern singing all the way up the coast.',
  'Forty winters on this point, and the stones have not moved once.',
  'Fog is the only visitor who never knocks.',
];

/** His n-th line of a visit; the first line moves on by one each UTC day, so a returning walker hears something new. */
export function keeperLine(n: number, dayIndex: number): string {
  const k = KEEPER_LINES.length;
  return KEEPER_NAME + ': ' + KEEPER_LINES[(((n + dayIndex) % k) + k) % k];
}

/** The lighthouse's one calm line (tap it): lit after dark, resting by day. */
export function lighthouseLine(dark: boolean): string {
  return dark
    ? 'The lighthouse lamp burns steady over the water. Out at sea, someone is glad of it.'
    : 'The little lighthouse: whitewashed stone, one red band, its lamp resting until dusk.';
}

/** Is a world point (on the ground plane, x z) on the lighthouse or its rocky point? */
export function onLighthouse(x: number, z: number): boolean {
  return Math.hypot(x - COAST_LIGHT[0], z - COAST_LIGHT[1]) < 2.1;
}

/** The lighthouse body's half width plus the rocks right under it, and the screen margins kept clear (world units). */
const LIGHT_R = 1.45, LIGHT_MARGIN = 0.35, PLAYER_MARGIN = 1.1;

/**
 * How far the camera's follow point shifts (world x, z) so the lighthouse stays whole on screen while you walk the coast's east
 * end. `yaw` = the view's yaw; `halfW` = half the screen width in world units. The lean grows from x 16 to 21 (no jump), only ever
 * moves along the screen's left-right, and never pushes the avatar closer than PLAYER_MARGIN to a screen edge.
 */
export function coastLean(px: number, pz: number, yaw: number, halfW: number): { x: number; z: number } {
  const w = Math.max(0, Math.min(1, (px - 16) / 5));
  if (w === 0 || halfW <= PLAYER_MARGIN) return { x: 0, z: 0 };
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  // The lighthouse's centre along the screen's right, measured from the avatar.
  const s = (COAST_LIGHT[0] - px) * rx + (COAST_LIGHT[1] - pz) * rz;
  const room = halfW - LIGHT_MARGIN - LIGHT_R;
  let c = 0;
  if (s > room) c = s - room;
  else if (s < -room) c = s + room;
  const most = halfW - PLAYER_MARGIN;
  c = Math.max(-most, Math.min(most, c)) * w;
  return { x: c * rx, z: c * rz };
}
