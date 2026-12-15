// ---------- 3.2b NEW MONSTERS: Wickling (easy) + Tomb Ram (hard) (PLAN-CONTROLS-MOBS part B, B3 / B5) ----------
// ALL behind NEW_MOBS_ENABLED (ON since D11, 15 Dec; was false): only a crypt run STARTED with the flag gets them (run.mobs); enemies
// are converted, never added (a burst Wickling pays nothing, so gold and gems can only go down a little). Trial switch in the address: ?mobs=1 (shared dungeon/newMobs.ts newMobsOnOf). Every number here and in
// ENEMIES.wickling / ENEMIES.tomb_ram is a PROPOSAL (OWNER OPEN).

/** Kill switch: false = no run gets Wicklings or Tomb Rams. */
export const NEW_MOBS_ENABLED = true;

// WICKLING (exploder, EASY): a walking candle. Next to you (within ATTACK_REACH) its flame grows ENEMIES.wickling.windupMs, then it
// BURSTS: everyone within WICKLING_BURST_PX of its middle is hit (a roll's safe window dodges it). It is gone after the burst
// (no xp, no drop, no gems: only a kill pays). One hit kills it (3 hp; the weakest sword hits 4).
export const WICKLING_BURST_PX = 44;

// TOMB RAM (charger, HARD): it paws the floor ENEMIES.tomb_ram.windupMs with a red LANE locked at the start, then charges straight
// at RAM_CHARGE_SPEED_PX_S for up to RAM_CHARGE_MAX_PX. The charge hits the player ONCE when it passes within RAM_HIT_PX (a roll's safe
// window dodges it). A charge that ends on a wall or a solid prop leaves it DAZED RAM_DAZE_MS: it does nothing (hit it now).
/** It starts to paw only within this range (px) with a free line to the player. */
export const RAM_CHARGE_RANGE_PX = 160;
export const RAM_CHARGE_SPEED_PX_S = 180;
export const RAM_CHARGE_MAX_PX = 224;
export const RAM_HIT_PX = 20;
export const RAM_DAZE_MS = 1500;
/** The charge stops this far short of the wall it runs into (px: its body, so it never stands half in the wall). */
export const RAM_WALL_STOP_PX = 12;

/** How many enemies of a floor become a Wickling / a Tomb Ram (index = floor - 1; the last value holds deeper). No enemy is added. */
export const NEW_MOBS_WICKLINGS_PER_FLOOR: readonly number[] = [1, 1, 2];
export const NEW_MOBS_RAMS_PER_FLOOR: readonly number[] = [0, 1, 1];
/** A Tomb Ram only in a room at least this many blocks on its short side (room to charge and to step out of the lane). */
export const RAM_ROOM_MIN_BLOCKS = 4;
