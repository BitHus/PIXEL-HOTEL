// ---------- C6 EVERY KIND ITS OWN BLOW (23 Dec; vault note 'Crypt vechten opnieuw', packet C6) ----------
// Rules: shared/src/dungeon/foeMoves.ts. Only a crypt run STARTED with the switch on gets it (run.foeMoves); older saved runs, the mine
// and the simulation's old columns keep the one circle blow. Damage, wind-up and rest stay those of ENEMIES; only WHERE the blow lands
// changes, so every kind has another safe place. All numbers are the manager's to tune (npm run simulate:dungeon -- 200 2 fight2-only).

/** Kill switch: false = new crypt runs keep the circle blow for every plain enemy. */
export const FOE_MOVES_ENABLED = true;

// LEAP (slime, twin ooze, small ooze): it jumps onto the spot where you stood when it sank down. Safe place: anywhere else.
/** It leaps from this far (px) with a free line; the last LEAP_AIR_MS of its wind-up it is in the air. */
export const LEAP_RANGE_PX = 104;
export const LEAP_AIR_MS = 400;
/** The landing circle (px, to the player's middle). */
export const LEAP_RADIUS_PX = 36;
export const LEAP_RADIUS_TWIN_PX = 44;
export const LEAP_RADIUS_BIT_PX = 26;

// SWEEP (skeleton, mimic): a wide swing in front of it. Safe place: beside or behind it.
/** The cone: how far (px) and how wide (degrees, whole angle). It turns with you until SWEEP_LOCK_MS before the blow. */
export const SWEEP_REACH_PX = 64;
export const SWEEP_ARC_DEG = 100;
export const SWEEP_LOCK_MS = 400;

// DIVE (bat): straight through you and out the other side. Safe place: one step across its line.
/** It dives from this far (px), DIVE_PAST_PX beyond where you stood (or to the first wall), at this speed; it hits within DIVE_HIT_PX of its line. */
export const DIVE_RANGE_PX = 104;
export const DIVE_PAST_PX = 56;
export const DIVE_SPEED_PX_S = 300;
export const DIVE_HIT_PX = 17;

// THE ANSWER PAYS: a blow you stepped out of leaves its owner open (it reels MISS_OPEN_STAGGER_MS and the next hit within DODGE_OPEN_MS is
// a finisher, as after a roll through a blow), but only while you stay this near (px): running away opens nothing.
export const MISS_OPEN_STAGGER_MS = 700;
export const MISS_OPEN_NEAR_PX = 112;

/** A PACK ROOM'S GOAL: cleared without one blow landing on you, the room leaves you a ward (Player.ward: the next enemy hit on this floor does nothing). */
export const CLEAN_ROOM_WARD = true;
