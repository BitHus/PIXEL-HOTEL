// ---------- Ground drops (OB-8, docs/PLAN-OB-REWORK.md section 2) ----------
// Loot that pops out on the ground and flies to the avatar. Numbers marked OWNER OPEN are proposals.

/** The pop flight from the source to where the drop lands (ms). */
export const DROP_POP_MS = 140;
/** The highest point of the pop arc above the ground (display only, px). */
export const DROP_POP_HEIGHT_PX = 10;
/** How far a drop lands from its source (px, both ends included): inside a 32 px block (half = 16), so ore stays in the broken cell. */
export const DROP_SCATTER_MIN_PX = 4;
export const DROP_SCATTER_MAX_PX = 12;
/** OWNER OPEN: a drop waits this long after it spawned before it can fly to the avatar (so the pop is seen). */
export const DROP_PICKUP_DELAY_MS = 350;
/** OWNER OPEN: the avatar pulls a drop within this many px of its feet (plan proposal 48; 64 because the avatar stops at dig reach, up to about 48 px from the broken block, plus the scatter)... */
export const DROP_MAGNET_PX = 64;
/** ...and gold and gems from this far (they fly faster and on a curve). */
export const DROP_MAGNET_FAST_PX = 80;
/** A flying drop is picked up once it is this close to the avatar (px). */
export const DROP_TOUCH_PX = 12;
/** The magnet flight: start speed, acceleration and top speed (px/s, px/s^2). Always faster than any walk. */
export const DROP_MAGNET_SPEED = 160;
export const DROP_MAGNET_ACCEL = 900;
export const DROP_MAGNET_MAX_SPEED = 480;
/** Gold and gems curve in: the sideways share of the speed at the edge of the radius (0 = straight). */
export const DROP_MAGNET_CURVE = 0.5;
/** At most this many drops lie on one floor or room; past it new loot goes straight to the bag. */
export const DROP_CAP_PER_ROOM = 60;

// ---------- Room drops (owner 30 Nov, docs/RESEARCH-DROPS-RARITY.md ideas 1, 6, 8; NOTES ROOM DROPS) ----------
// The same ground drops in the hotel, tavern and farm: a broken block or a harvested plant pops its items out, and the player can drop
// bag materials at their feet. Nothing is ever lost: a drop nobody takes goes back to the bag when its life ends.

/** Kill switch: false = breaks and harvests put their items straight in the bag again (as before 30 Nov) and nothing can be dropped. */
export const ROOM_DROPS_ENABLED = true;
/** A room drop lies this long (ms), then goes back to the bag of whoever made it (the breaker or the dropper), never deleted. */
export const DROP_LIFE_MS = 120_000;
/** At most this many ground drops per room; past it a new drop merges into the nearest pile of the same item (else a break drop goes straight to the bag). */
export const ROOM_DROP_CAP = 40;
/** A player's own drop does not fly back to them for this long (ms) after they dropped it. */
export const DROP_OWNER_DELAY_MS = 3000;
/** The Drop button asks first for a ranked item (rare and up) or more than this many at once. */
export const DROP_CONFIRM_OVER = 10;

/** Room BREAK drops pull from this far (px): punch reach (BLOCK_REACH 3 cells) plus half a cell, so a block broken at full reach still flies
 *  to the avatar (owner: picked up automatically). Player drops keep the normal DROP_MAGNET_PX. */
export const ROOM_BREAK_MAGNET_PX = 3.5 * 32;
