// START IN THE TOWN (owner 3 Dec, docs/PLAN-CASTLE-SQUARE.md 3.1): while the castle square is on (CASTLE_SQUARE_ENABLED or ?square=1), a NEW
// game opens on the square (arrival at the south arch), not in the tavern. Nothing about it is stored (no SAVE bump): the start place follows
// from "this game was just made" + the flag. The first-steps guide (guideV2.json) stays the same list; while the player stands on the square a
// step whose target lives elsewhere (the tavern's taps, the land's dirt, the lake's water) points at the Worlds (Travel) button, and the
// Travel map pulses the pin of the place that step needs. Pure: the client passes the flag and the step.
import type { GuideV2Target } from './guideV2.ts';
import type { StartVariant } from './startBar.ts';

/** A Travel map pin a guide step needs (client three/game/travelMap3d.ts PinId names). */
export type GuideTravelPin = 'tavern' | 'realm' | 'lakeside';

/** The Worlds (Travel) button target: the travel pin is the way there. */
export const WORLDS_TARGET: GuideV2Target = { kind: 'hudButton', button: 'worlds' };

/**
 * Does a game that was just opened start on the square? Only a NEW game (fresh = its start variant) with the square on. The 'bar' trial
 * (?start=bar, START BEHIND YOUR BAR) is an explicit opt-in to start behind the bar, so it keeps the bar; an older save never moves.
 */
export function startsOnSquare(fresh: StartVariant | null, squareOn: boolean): boolean {
  return squareOn && fresh === 'classic';
}

/**
 * Where a guide step points while the player is ON THE SQUARE: the target itself when it can be found there (a free cell near the avatar,
 * a HUD button), else the Worlds button plus the travel pin of the place it needs. oneWorld: the land has no pin of its own (the tavern's
 * back door opens it), so land steps name the tavern pin.
 */
export function squareGuideTarget(t: GuideV2Target, oneWorld: boolean): { target: GuideV2Target; pin: GuideTravelPin | null } {
  const land: GuideTravelPin = oneWorld ? 'tavern' : 'realm';
  switch (t.kind) {
    case 'hudButton':
      return { target: t, pin: null };
    case 'cell':
      if (t.where === 'near_avatar') return { target: t, pin: null };
      return { target: WORLDS_TARGET, pin: t.where === 'water_edge' ? 'lakeside' : land };
    case 'building':
      return { target: WORLDS_TARGET, pin: t.building === 'tavern' ? 'tavern' : land };
    case 'block':
    case 'plot':
      return { target: WORLDS_TARGET, pin: land }; // plots (the tavern front, a home, the land edge) are on the land
  }
}
