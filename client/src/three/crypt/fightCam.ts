// C2 / C3 THE FIGHT, seen from the client (22 Dec): when is there a fight, and what the camera does with it. Pure: no THREE, no clock.
// - A FOE COUNTS only while it is awake (a sleeping pack or bat is no fight) and in sight.
// - THE CAMERA leans in over CAM_IN_S and moves a third of the way toward the foes; CAM_HOLD_S after the last one it eases back. It
//   multiplies the player's own zoom (cameraRig setFocus), so a pinch or a turn stays the player's. Reduced motion: it does not move.
import { DUNGEON_BLOCK, ENEMY_CHASE_RANGE, packAsleep, type DungeonRun, type Enemy } from '@pixel-hotel/shared';

/** Foes this near (blocks) pull the camera in. */
export const CAM_FOE_BLOCKS = 3;
export const CAM_ZOOM = 0.18;
/** 24 Dec: on an upright phone it comes closer: there is height to spare, and 4.8 blocks across still hold every blow round you. */
export const CAM_ZOOM_PHONE = 0.46;
export const CAM_IN_S = 0.4;
export const CAM_OUT_S = 0.7;
export const CAM_HOLD_S = 1.5;
/** The view moves this share of the way to the foes, at most CAM_SHIFT_MAX units. */
export const CAM_SHIFT = 1 / 3;
export const CAM_SHIFT_MAX = 0.9;
const SHIFT_TAU_S = 0.28;
/** SET PAIRS: from this near (blocks) the view keeps both of a pair in the picture, also while they sleep: this much room beside their
 *  middles (units), never wider than this zoom, and how fast it goes there (s). */
export const CAM_PAIR_BLOCKS = 7;
export const CAM_PAIR_MARGIN = 1;
export const CAM_PAIR_ZOOM_MIN = 0.72;
const PAIR_TAU_S = 0.2;

/** True while this enemy sleeps: its pack has not woken, or it is a bat that still hangs (a life run). */
export function foeAsleep(run: Pick<DungeonRun, 'packs' | 'life'>, e: Pick<Enemy, 'id' | 'kind' | 'awake'>): boolean {
  return packAsleep(run, e) || (!!run.life && e.kind === 'bat' && !e.awake);
}

/** The awake foes in sight within `px` of the player. */
export function foesNear(run: Pick<DungeonRun, 'packs' | 'life' | 'enemies' | 'player'>, shown: (id: number) => boolean, px: number): Enemy[] {
  return run.enemies.filter((e) => e.hp > 0 && !foeAsleep(run, e) && Math.hypot(e.x - run.player.x, e.y - run.player.y) <= px && shown(e.id));
}

/** SET PAIRS: the living members of a set pair near the player, asleep or awake, once one of them is `inView` (drawn, no wall between): the
 *  other may still stand behind the door post, and the view is then already on the place where it shows. */
export function pairNear(run: Pick<DungeonRun, 'packs' | 'enemies' | 'player'>, inView: (id: number) => boolean): Enemy[] {
  return (run.packs ?? []).filter((p) => p.duo && !p.cleared).flatMap((p) => {
    const near = run.enemies.filter((e) => p.ids.includes(e.id) && e.hp > 0 && Math.hypot(e.x - run.player.x, e.y - run.player.y) <= CAM_PAIR_BLOCKS * DUNGEON_BLOCK);
    return near.some((e) => inView(e.id)) ? near : [];
  });
}

/** The view's focus: zoom and shift (units), as cameraRig setFocus takes them. */
export interface Focus {
  zoom: number;
  x: number;
  z: number;
}

/**
 * The fight's own focus `f`, changed as little as needed so the player and every foe (units from the player) are inside the picture from left
 * to right: first less zoom, then a shift. `right` = the screen's right on the ground, `half` = half the picture's width in units at zoom 1,
 * `own` = how far right of the unshifted view's middle the player stands (the follow leaves some slack).
 */
export function framePair(f: Readonly<Focus>, foes: readonly { x: number; z: number }[], right: { x: number; z: number }, half: number, own = 0): Focus {
  if (foes.length === 0) return { ...f };
  const us = [own, ...foes.map((e) => own + e.x * right.x + e.z * right.z)];
  const lo = Math.min(...us) - CAM_PAIR_MARGIN;
  const hi = Math.max(...us) + CAM_PAIR_MARGIN;
  const zoom = Math.max(CAM_PAIR_ZOOM_MIN, Math.min(f.zoom, (2 * half) / (hi - lo)));
  const hw = half / zoom;
  const now = f.x * right.x + f.z * right.z;
  const want = hi - lo >= 2 * hw ? (hi + lo) / 2 : Math.max(hi - hw, Math.min(lo + hw, now));
  return { zoom, x: f.x + (want - now) * right.x, z: f.z + (want - now) * right.z };
}

/** One frame of the way to a focus (reduced motion: the view stays where the player put it). */
export function easeFocus(f: Readonly<Focus>, to: Readonly<Focus>, dtS: number, reduced: boolean): Focus {
  if (reduced) return { zoom: 1, x: 0, z: 0 };
  const k = 1 - Math.exp(-Math.max(0, dtS) / PAIR_TAU_S);
  return { zoom: f.zoom + (to.zoom - f.zoom) * k, x: f.x + (to.x - f.x) * k, z: f.z + (to.z - f.z) * k };
}

/** A fight is on: an awake foe in sight within the chase range, or any blow on its way. */
export function fightOn(run: Pick<DungeonRun, 'packs' | 'life' | 'enemies' | 'player'>, shown: (id: number) => boolean): boolean {
  return run.enemies.some((e) => e.hp > 0 && e.windupMs > 0) || foesNear(run, shown, ENEMY_CHASE_RANGE).length > 0;
}

export interface FightCam {
  /** 0..1 linear progress of the lean-in. */
  p: number;
  /** Seconds since a foe was near. */
  quiet: number;
  /** The view's shift (world units). */
  x: number;
  z: number;
}

export const FIGHT_CAM_OFF: Readonly<FightCam> = { p: 0, quiet: CAM_HOLD_S, x: 0, z: 0 };

/** Eased 0..1. */
export function camK(c: Pick<FightCam, 'p'>): number {
  return c.p * c.p * (3 - 2 * c.p);
}

/** One frame: `foes` = the px positions of the foes that count (foesNear with CAM_FOE_BLOCKS), avatar in px. */
export function stepFightCam(c: Readonly<FightCam>, dtS: number, avatar: { x: number; y: number }, foes: readonly { x: number; y: number }[], reduced: boolean): FightCam {
  if (reduced) return { ...FIGHT_CAM_OFF };
  const dt = Math.max(0, dtS);
  const quiet = foes.length > 0 ? 0 : c.quiet + dt;
  const on = quiet < CAM_HOLD_S;
  const p = Math.min(1, Math.max(0, c.p + (on ? dt / CAM_IN_S : -dt / CAM_OUT_S)));
  let gx = 0;
  let gz = 0;
  if (foes.length > 0) {
    // The middle of the foes, not the nearest: it does not jump when another one steps closer.
    gx = (foes.reduce((a, f) => a + f.x, 0) / foes.length - avatar.x) * (CAM_SHIFT / DUNGEON_BLOCK);
    gz = (foes.reduce((a, f) => a + f.y, 0) / foes.length - avatar.y) * (CAM_SHIFT / DUNGEON_BLOCK);
    const d = Math.hypot(gx, gz);
    if (d > CAM_SHIFT_MAX) {
      gx *= CAM_SHIFT_MAX / d;
      gz *= CAM_SHIFT_MAX / d;
    }
  }
  const f = 1 - Math.exp(-dt / SHIFT_TAU_S);
  return { p, quiet, x: c.x + (gx - c.x) * f, z: c.z + (gz - c.z) * f };
}
