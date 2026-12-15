// D11 CRYPT 2 (LF18 readable dark, F16 b "you SEE danger coming"): two pure helpers for the 3D crypt, look only (no rule).
// - cryptSightPx: how far the fog lights blocks and draws enemies. A plain run sees CRYPT_SIGHT_PX (the torch's reach); a twist with a
//   shorter torch (the dark twist) keeps the old DUNGEON_LIGHT_PX, never less.
// - eyesInDark: an awake enemy in line of sight, beyond the light but within CRYPT_EYES_PX, shows two glinting eyes in the dark, so the
//   next fight is seen coming before it lights up. A sleeping bat (D2) shows none: it is asleep.
import { CRYPT_EYES_PX, CRYPT_SIGHT_PX, DUNGEON_BLOCK, DUNGEON_LIGHT_PX, type DungeonRun, type Enemy } from '@pixel-hotel/shared';

/** The fog's light radius (px) for a torch reach in world units. */
export function cryptSightPx(torchReachUnits: number): number {
  return Math.max(DUNGEON_LIGHT_PX, Math.min(CRYPT_SIGHT_PX, torchReachUnits * DUNGEON_BLOCK));
}

/** True when this enemy shows only its eyes: alive, awake, not drawn (outside the light), in sight and within CRYPT_EYES_PX. */
export function eyesInDark(run: Pick<DungeonRun, 'life'>, e: Pick<Enemy, 'kind' | 'hp' | 'awake' | 'mimic' | 'x' | 'y'>, drawn: boolean, inSight: boolean, avatarPx: { x: number; y: number }): boolean {
  if (drawn || !inSight || e.hp <= 0 || e.mimic) return false;
  if (run.life && e.kind === 'bat' && !e.awake) return false;
  return Math.hypot(e.x - avatarPx.x, e.y - avatarPx.y) <= CRYPT_EYES_PX;
}
