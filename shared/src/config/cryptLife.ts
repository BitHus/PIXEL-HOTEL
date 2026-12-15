// ---------- D2 CRYPT LIFE (owner 14 Dec "the crypt is boring"; docs/IDEAS-14DEC.md M2 + M10, docs/PLAN-DEPTH-14DEC.md C3) ----------
// Rules: shared/src/dungeon/cryptLife.ts. Only a crypt run STARTED with the switch on gets it (run.life): older saved runs, the mine and
// the dungeon simulation play exactly as before. Never extra gold or gems: the breakables hold ONE wooden chest's roll carved out of the
// floor's chests, the landmark gives only hp or a ward. Every number below is a PROPOSAL (OWNER OPEN).

/** Kill switch: false = new crypt runs get no personality, no breakables and no landmark choice. */
export const CRYPT_LIFE_ENABLED = true;

// M2 PERSONALITY (behaviour never harder than before: a sleeping bat does nothing, a headless skeleton does not attack).
/** A bat hangs asleep until the player comes this close (px) or hits it; then it plays as before (it chased from ENEMY_CHASE_RANGE 192). */
export const BAT_WAKE_PX = 96;
/** A skeleton (not a mimic, not the king) that first drops to half hp or less loses its head: it pops this far away from the player (px). */
export const SKELETON_HEAD_POP_PX = 40;
/** Then it stumbles after the head at this share of its speed, for at most SKELETON_HEAD_SEARCH_MS (then the head snaps back anyway). */
export const SKELETON_HEADLESS_SPEED = 0.6;
export const SKELETON_HEAD_SEARCH_MS = 2200;
/** It fumbles at least this long before it can put the head back on (ms), and waits this long after (ms) before its next wind-up. */
export const SKELETON_HEAD_FUMBLE_MS = 600;
export const SKELETON_HEAD_ON_PAUSE_MS = 300;

// C3 BREAKABLES: crates, urns and skull piles that break in one tap (not solid: walking and enemies ignore them).
/** Breakables per floor at most, and per main room at most (never in the spawn room). */
export const SMASH_PER_FLOOR = 6;
export const SMASH_PER_ROOM = 2;
/** A tap on one walks the player within this reach (px, feet to its middle) and breaks it. */
export const SMASH_REACH_PX = 36;
/** A floor with at least this many plain wooden chests (no mimic) gives ONE of them to the breakables: one breakable holds that chest's
 *  exact roll (items, gold, spore, gems) and pops it out; the others are empty. Fewer = no carving and every breakable is empty. */
export const SMASH_CARVE_MIN_WOODEN = 2;

// M10 LANDMARK CHOICE: after the whisper the landmark offers two harmless gifts, ONE per floor.
/** The choice is open while the player stands within this many blocks of the landmark's middle. */
export const LANDMARK_PICK_BLOCKS = 2.6;
/** 'rest': heals this share of max hp. 'ward': the next enemy hit on this floor does nothing. */
export const LANDMARK_REST_HEAL = 0.2;

// D11 CRYPT 2 (owner F16 b "the fight feels empty" + LF18 "a fair first second"; rules: shared/src/dungeon/cryptFight.ts). Only a life
// run gets them (run.life). The enemies of a floor are MOVED, never added or removed: kinds, count, xp, drops and gold stay the same.
/** No enemy (but the Bone King and a mimic) starts within this many blocks (Chebyshev) of the floor's spawn / arrival stairs. */
export const CRYPT_SPAWN_SAFE_BLOCKS = 6;
/** A fight room (not the spawn room, not a calm room, not the arena) with no enemy takes one from a room that has two or more. */
export const CRYPT_SPREAD_ENABLED = true;
/** 3D crypt: blocks within this radius (px) of the avatar are lit and enemies there are drawn (was DUNGEON_LIGHT_PX 224; = the torch's
 *  8 units). A twist with a shorter torch keeps DUNGEON_LIGHT_PX. Every enemy acts from at most 192 px, so it is seen a block before. */
export const CRYPT_SIGHT_PX = 256;
/** 3D crypt EYES IN THE DARK: an awake enemy in line of sight beyond the light but within this range (px) shows two glinting eyes. */
export const CRYPT_EYES_PX = 416;
