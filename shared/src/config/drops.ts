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
/** PROPOSAL (owner 2 Dec: "everything flies to you when you are near, you do not have to stand in it"; was 64, gold and gems 80, room
 *  breaks 112): ONE pull radius for EVERY ground thing (items, ore, gems, gold, plant yields, room, realm, mine and crypt drops, the
 *  crypt/mine gem piles): 3.5 cells = punch / dig reach (3 cells) plus half a cell, so whatever you break in reach comes to you, and a
 *  drop lying a few steps away does too (the small doll characters stop farther from things). */
export const DROP_MAGNET_PX = 3.5 * 32;
/** Gold and gems: the same radius since 2 Dec (they still fly faster and on a curve). */
export const DROP_MAGNET_FAST_PX = DROP_MAGNET_PX;
/** A flying drop is picked up once it is this close to the avatar (px). */
export const DROP_TOUCH_PX = 12;
/** The magnet flight (PROPOSAL 2 Dec, was 160 / 900 / 480): it starts slow (the eye sees it lift off), then accelerates hard up to a
 *  top speed far above any walk (px/s, px/s^2). From the edge of the radius it lands in about 0.3 s. */
export const DROP_MAGNET_SPEED = 96;
export const DROP_MAGNET_ACCEL = 1600;
export const DROP_MAGNET_MAX_SPEED = 560;
/** GEM STACKS (owner 2 Dec, shared/src/gemStacks.ts): one gem drop shows as at most this many denomination gems (1 / 5 / 25 / 100 / 500). */
export const GEM_STACK_MAX_PIECES = 8;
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
/** A dropped item lands this far (px) from the dropper's feet, so it lies in sight and not under the doll. */
export const DROP_THROW_PX = 44;
/** After that delay the dropper takes it back only from this close (px, under DROP_THROW_PX minus the scatter): standing still never does, stepping to it does. */
export const DROP_OWN_REACH_PX = 24;
/** The Drop button asks first for a ranked item (rare and up) or more than this many at once. */
export const DROP_CONFIRM_OVER = 10;

/** What you broke or harvested yourself (rooms and the land) pulls from this far (px): past the farthest corner any punch reaches (the land
 *  with Long arms: 4 + 4 columns plus half a cell and the pop, about 6.8 cells), so it always flies to you, also while you stand still
 *  (owner 24 Dec; was 3.5 cells in rooms and 5 on the land: a corner punch or Long arms left it lying). */
export const BREAK_MAGNET_PX = 7 * 32;
