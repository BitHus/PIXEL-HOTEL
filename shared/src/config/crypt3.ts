// ---------- D17 CRYPT 3 (ROADMAP D17; docs/PLAN-DEPTH-14DEC.md C4 + C6, docs/IDEAS-14DEC.md M4) ----------
// Rules: shared/src/dungeon/bossPhases.ts (the Bone King in three phases, his armour falls off) and shared/src/dungeon/traps.ts (spike
// plates and dart walls that warn before they fire). Only a crypt LIFE run (run.life) STARTED with the switch on gets them (run.bossPhases,
// run.traps: optional fields, no SAVE bump; older saved runs, the mine and the old-run columns of the simulation play as before).
// Every number below is a PROPOSAL (OWNER OPEN).

/** Kill switch: false = new crypt runs fight the old one-attack Bone King. */
export const BOSS_PHASES_ENABLED = true;
/** Kill switch: false = new crypt runs get no traps. */
export const TRAPS_ENABLED = true;

// ---- THE BONE KING IN PHASES ----
/** Phase 2 starts when his hp drops to this share of max hp or lower, phase 3 at the second value (thirds: 60 hp -> 40, 20). */
export const BOSS_PHASE_AT: readonly [number, number] = [2 / 3, 1 / 3];
/** A phase change staggers him this long (ms): the wind-up going on is dropped, his armour clatters off, he does nothing. */
export const BOSS_STAGGER_MS = 900;
/** READABLE BOSSES (23 Dec; vault 'Diep - mijn en crypt' point 8): a boss blow you stepped out of or rolled through (within MISS_OPEN_NEAR_PX)
 *  leaves the boss STUCK this long (ms): it neither walks nor attacks. Long enough to see it, walk back from the edge of the slam and land
 *  the whole three-hit combo (bossPhases.test.ts keeps that promise). Then it rests BOSS_AFTER_OPEN_MS before its next wind-up. A blow
 *  that hits you opens nothing. Counts for the Bone King (fight2 runs) and the mine's warden. */
export const BOSS_OPEN_MS = 1800;
export const BOSS_AFTER_OPEN_MS = 400;
/** The armour pieces that fall off when phase 2 / phase 3 begins (ids the client maps to model joints). */
export const BOSS_ARMOR_PIECES: { readonly 2: readonly string[]; readonly 3: readonly string[] } = {
  2: ['pauldron_l', 'pauldron_r'],
  3: ['breastplate', 'belt'],
};
/** Without armour he is softer: a player hit does this much more in phase 1 / 2 / 3. */
export const BOSS_EXPOSED_PLUS: readonly [number, number, number] = [0, 1, 2];
/** The moves of phases 2 and 3, in turn (phase 1 = the old hammer blow only). melee = the old blow (his wind-up, ENEMY_MISS_RANGE). */
export const BOSS_PATTERN: { readonly 2: readonly BossMoveId[]; readonly 3: readonly BossMoveId[] } = {
  2: ['slam', 'melee'],
  3: ['rain', 'melee', 'slam'],
};
export type BossMoveId = 'melee' | 'slam' | 'rain' | 'sweep';
/** Phase 3 waits this share of his attack cooldown between moves (he is angrier). */
export const BOSS_P3_COOLDOWN_MULT = 0.85;
/** SLAM: a ring around the spot he stands on; it hits within this radius (px) after the wind-up. Walk out (80 px/s: 88 px in the
 *  wind-up) or roll. Starts like his blow: the player within ATTACK_REACH. */
export const BOSS_SLAM_WINDUP_MS = 1100;
export const BOSS_SLAM_RADIUS_PX = 72;
export const BOSS_SLAM_HIT: readonly [number, number] = [6, 9];
/** BONE RAIN: BOSS_RAIN_SPOTS marked circles (one on the player, the rest BOSS_RAIN_SPREAD_PX around it); after the wind-up bones fall
 *  on them, one hit at most. Starts from up to BOSS_RAIN_REACH_PX with a free line (it punishes keeping away). */
export const BOSS_RAIN_WINDUP_MS = 1200;
export const BOSS_RAIN_SPOTS = 3;
export const BOSS_RAIN_RADIUS_PX = 26;
export const BOSS_RAIN_SPREAD_PX = 48;
export const BOSS_RAIN_REACH_PX = 160;
export const BOSS_RAIN_HIT: readonly [number, number] = [4, 6];

// ---- THE STONE WATCHER (28 Dec, manager; Codex advice 649 points 3 to 9) ----
// The second fighter of the boss floor: the king's hp, xp, speed, phases, openings and loot (his enemy kind stays 'bone_king', so the Book, the
// prizes and the tiers count him too), but two blows of his own in EVERY phase: the slam above and a sweep. Only in runs started with run.watcher.
/** Kill switch: false = new crypt runs never meet him. */
export const WATCHER_ENABLED = true;
/** One in this many crypt trips (by the run's seed) has him instead of the king. */
export const WATCHER_ONE_IN = 3;
/** SWEEP: one arm through the cone of a skeleton's sweep (SWEEP_REACH_PX, SWEEP_ARC_DEG). It turns with you until the lock, then the way is fixed:
 *  walk behind his arm or roll. Starts from ATTACK_REACH like his slam. Parry makes it longer, like the king's blow. */
export const WATCHER_SWEEP_WINDUP_MS = 1000;
export const WATCHER_SWEEP_LOCK_MS = 600;
export const WATCHER_SWEEP_HIT: readonly [number, number] = [4, 6];
/** His blows per phase, in turn. */
export const WATCHER_PATTERN: { readonly 1: readonly BossMoveId[]; readonly 2: readonly BossMoveId[]; readonly 3: readonly BossMoveId[] } = {
  1: ['slam', 'sweep'],
  2: ['sweep', 'sweep', 'slam'],
  3: ['slam', 'sweep'],
};

// ---- TRAPS WITH A WARNING ----
/** Traps per floor (index floor - 1, the last value for deeper floors): spike plates and dart walls. */
export const TRAP_SPIKES_PER_FLOOR: readonly number[] = [1, 2, 2];
export const TRAP_DARTS_PER_FLOOR: readonly number[] = [1, 1, 1];
/** Every trap fires once per period (ms) at its own offset (a whole number of ticks); it warns (blinks) this long before (ms). */
export const TRAP_PERIOD_MS = 3200;
export const TRAP_WARN_MS = 900;
/** Spikes stay up this long after firing (look only; they hurt only at the moment they spring). */
export const TRAP_SPIKES_UP_MS = 500;
/** Damage before armour (fixed: a trap rolls nothing). */
export const TRAP_SPIKE_DAMAGE = 2;
export const TRAP_DART_DAMAGE = 2;
/** A dart hits the player within this many px of its line. */
export const TRAP_DART_HIT_PX = 12;
/** A dart line crosses at least / at most this many floor blocks. */
export const TRAP_DART_MIN_BLOCKS = 3;
export const TRAP_DART_MAX_BLOCKS = 7;
/** No trap within this many blocks (Chebyshev) of the spawn / arrival point, nor within TRAP_EXIT_SAFE_BLOCKS of the exit. */
export const TRAP_SPAWN_SAFE_BLOCKS = 5;
export const TRAP_EXIT_SAFE_BLOCKS = 1;
