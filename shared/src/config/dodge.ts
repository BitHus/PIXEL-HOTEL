// ---------- L7 DODGE ENEMIES (owner 3 Dec: enemies that shoot, lasers you must dodge; docs/ROADMAP.md L7) ----------
// ALL behind DODGE_ENEMIES_ENABLED (ON since D11, 15 Dec; was false): a run only gets these when it is started with the flag (run.dodge
// is set); runs already going and Today's crypt keep what they had. Enemies are converted, never added (no extra drops or gold). Trial switch in the address: ?dodge=1 (shared dungeon/dodgeSpawn.ts dodgeEnemiesOnOf).
// Every number here is a PROPOSAL (OWNER OPEN). Stats of the two enemies: ENEMIES.ash_bowman / ENEMIES.laser_sentinel.

/** Kill switch: false = no run gets ranged enemies, laser sentinels or laser rooms. */
export const DODGE_ENEMIES_ENABLED = true;
/** Accessibility 'slower telegraphs' (run.dodge.slow): every aim line and warning line of this file lasts this many times longer. */
export const TELEGRAPH_SLOW_MULT = 1.5;

// ASH BOWMAN (PLAN-CONTROLS-MOBS B3 M4): keeps 4 to 5 blocks away, aims ENEMIES.ash_bowman.windupMs with a line on the floor, then one slow arrow.
/** It backs off when the player is nearer than MIN and walks closer beyond MAX (px; 4 and 5 blocks). */
export const BOWMAN_KEEP_MIN_PX = 128;
export const BOWMAN_KEEP_MAX_PX = 160;
/** It starts to aim only within this range with a free line to the player (px). */
export const BOWMAN_SHOOT_RANGE_PX = 176;
/** Weak up close: nearer than this it never aims, it only backs off (px). */
export const BOWMAN_CLOSE_PX = 48;
/** The aim line follows the player until the last LOCK ms of the wind-up; then it stays put (step off it). */
export const BOWMAN_LOCK_MS = 300;
/** The arrow: speed (px/s; the player walks 80), how near the player's middle it hits (px) and how far it flies (px). */
export const ARROW_SPEED_PX_S = 150;
export const ARROW_HIT_PX = 10;
export const ARROW_RANGE_PX = 288;

// LASER SENTINEL: a ruin eye that never moves; it charges ENEMIES.laser_sentinel.windupMs with a thin warning line along its row or
// column (towards the player), then the beam burns for BEAM_FIRE_MS.
/** It wakes within this range with a free line to the player (px). */
export const SENTINEL_RANGE_PX = 192;
/** The beam's longest reach (px; walls and solid props stop it sooner) and its half width (px from the line to the player's middle). */
export const SENTINEL_BEAM_PX = 256;
export const BEAM_HALF_PX = 10;
export const BEAM_FIRE_MS = 300;

// LASER ROOM (data: shared/data/dungeonRooms.json laserRooms): wall beams on a rhythm; they only run while the player is this near (px).
export const LASER_ROOM_WAKE_PX = 256;

/** How many enemies of a floor become bowmen / sentinels (index = floor - 1; the last value holds for deeper floors), and from which floor one laser room appears. */
export const DODGE_BOWMEN_PER_FLOOR: readonly number[] = [1, 2, 2];
export const DODGE_SENTINELS_PER_FLOOR: readonly number[] = [1, 1, 2];
export const DODGE_LASER_ROOM_FROM_FLOOR = 1;
