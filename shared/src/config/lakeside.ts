// ---------- Lakeside: woodcutting and fishing (section 10d, step 9f) ----------
/** The lakeside's cells (= BUILD_CELL, tested): the pond is drawn and walked on this grid. The room is 18 x 12 cells. */
export const LAKE_CELL = 32;
/**
 * POND (A3, 19 Nov; docs/NOTES.md POND ART SET): the pond as a VERTEX grid of terrain levels, (cols + 1) x (rows + 1) = 19 x 13 digits:
 * 0 grass, 1 sand, 2 shallow water, 3 deep water. Cell (c, r) has the corners NW = [r][c], NE = [r][c + 1], SE = [r + 1][c + 1],
 * SW = [r + 1][c]; the four corners of a cell never differ by more than 1 (tested). A cell whose corners are all 2 or more is WATER
 * (blocks walking, the pier excepted); a cell with some corners under 2 is land or shore (walkable).
 */
export const LAKE_LEVELS: readonly string[] = [
  '0000000000000000000',
  '0000000011111111100',
  '0000000112212222110',
  '0000000122222332210',
  '0000001123333333210',
  '0000001223333333210',
  '0000001222333322210',
  '0000001112332222110',
  '0000000012222221100',
  '0000000011111111000',
  '0000000000000000000',
  '0000000000000000000',
  '0000000000000000000',
];
/** The wooden pier (walkable) reaching east into the pond from the west shore: 5 cells, cell aligned (floor px). */
export const LAKE_PIER = { x: 192, y: 160, w: 160, h: 32 } as const;
/**
 * Pond decor (look only, never in the way; anchor = bottom centre, px): reeds on the shore, rocks on the sand, a rowboat on deep
 * water, a lantern post at the pier's shore end. Sizes are the art's (32x48, 32x32, 64x40, 32x64).
 */
export const LAKE_POND_DECOR: readonly { kind: 'reeds' | 'rocks' | 'rowboat' | 'lantern'; x: number; y: number }[] = [
  { kind: 'lantern', x: 204, y: 160 },
  { kind: 'rowboat', x: 432, y: 150 },
  { kind: 'reeds', x: 266, y: 252 },
  { kind: 'reeds', x: 522, y: 118 },
  { kind: 'reeds', x: 498, y: 250 },
  { kind: 'rocks', x: 240, y: 286 },
  { kind: 'rocks', x: 560, y: 212 },
];
/** The 8 trees: anchor = the bottom middle of the trunk. They stay (a stump) when felled. */
export const LAKE_TREES: readonly { x: number; y: number }[] = [
  { x: 48, y: 96 }, { x: 112, y: 64 }, { x: 176, y: 96 }, { x: 48, y: 224 },
  { x: 144, y: 256 }, { x: 208, y: 288 }, { x: 432, y: 352 }, { x: 528, y: 320 },
];
/** A tree's trunk footprint (blocks walking), px: it sits in the bottom half of one cell (the anchors are on cell centres). */
export const TREE_FOOTPRINT = { w: 24, d: 16 } as const;
/** Bushes: decoration only (drawn, never in the way). */
export const LAKE_BUSHES: readonly { x: number; y: number }[] = [
  { x: 24, y: 160 }, { x: 96, y: 150 }, { x: 250, y: 344 }, { x: 392, y: 344 },
  { x: 488, y: 336 }, { x: 556, y: 352 }, { x: 24, y: 330 }, { x: 170, y: 330 },
];
/** A tree falls after this many hits (a swing counts hitsPerSwing hits: the steel axe 2). */
export const TREE_HITS = 5;
/** The axe cooldown, ms: each tap is one swing, taps during the cooldown are ignored. */
export const AXE_COOLDOWN_MS = 400;
/** A felled tree gives this much wood (both ends included), plus a rolled rank drop (resin, amber, golden acorn). */
export const TREE_WOOD_MIN = 2;
export const TREE_WOOD_MAX = 3;
/** A felled tree grows back after this long of real time (also while the game is closed), ms. */
export const TREE_REGROW_MS = 5 * 60_000;
/** The avatar stands within this distance (feet to the tree's base) to swing, px. */
export const CHOP_REACH_PX = 40;
/** The avatar casts from a free spot within this distance of the water, px. */
export const CAST_REACH_PX = 24;
/**
 * A3 (owner 19 Nov, 'tapping the water walks all around it'): a tap on the water picks the cast spot with the least
 * path length (px) from the avatar + CAST_AIM_WEIGHT x its straight distance to the tap: the nearest shore or pier spot by walking,
 * turned a little toward the tap, never a walk around the pond.
 */
export const CAST_AIM_WEIGHT = 0.5;
/** The bobber lands at least this far from the avatar, px. 25 Dec (owner: 'waar je klikt'): was 80, which pushed every tap near the bank away. */
export const CAST_MIN_PX = 36;
/** 25 Dec WHERE YOU TAP: a line flies at most this far (px); farther = as far as it goes that way. */
export const CAST_FAR_PX = 192;
/** 25 Dec: to land on the tap the avatar walks at most this much farther than to its nearest cast spot, px (never a walk round the pond). */
export const CAST_WALK_PX = 384;
/** FIXLIST FI-4: the bobber lands at least this far from the pier's edge (its posts stand on the edge), px. Look only: no catch odds or timing. */
export const PIER_CLEAR_PX = 16;
/** F3 (22 Dec) THE LINE NEVER CROSSES THE PIER: a shore cast passes the planks at least this far off, px (a hair of air beside the edge). */
export const LINE_PIER_PAD_PX = 2;
/** F3: a cast FROM the pier runs over the planks for at most this many px (from the middle of a cell straight or slanted off its edge). */
export const LINE_OVER_PIER_PX = 24;
/** F3: to get a clear line the avatar walks at most this much farther than to the nearest cast spot, px (two cells slanted); is there no clear
 *  spot that near, the bobber lands on the avatar's own side of the pier. */
export const CAST_CLEAR_WALK_PX = 64 * Math.SQRT2;
/** The fishing session runs in fixed ticks, like the dungeon, ms (finer than the dungeon's 100: the reel is a moving bar). */
export const FISH_TICK_MS = 50;
/** The bobber floats this long before a bite (random between), ms. */
export const FISH_WAIT_MIN_MS = 2000;
export const FISH_WAIT_MAX_MS = 8000;
/** J10 BOBBER DIP: the bobber stays UNDER the water this long (tap while it is under to hook; it comes back up after), by the rank
 *  of the fish: the rarer, the shorter. Owner 23 Dec: the old 700 to 450 was too short to tap. */
export const FISH_BITE_MS = { common: 2000, rare: 1800, ultra_rare: 1600, legendary: 1400 } as const;
/** J10: a tap or press while the bobber still floats (before the dip) = 'early': the line comes up (nothing lost, the cast is
 *  wasted) and a new cast waits this long, so fast tapping is never a way to hook. [OWNER OPEN] */
export const FISH_EARLY_LOCK_MS = 800;
/**
 * THE REEL (owner's change after the first playtest, like Stardew Valley's bar): a bar from 0 to
 * FISH_BAR (positions are in bar units). A fish swims back and forth in it; the player moves a
 * green catch box that follows the fish: HOLD (or tap) pushes the box to the right, and it falls
 * back to the left by itself. While the fish is inside the box the catch bar fills; outside it
 * drains. Full = caught, empty = it escapes.
 */
export const FISH_BAR = 100;
/** The catch bar (0 to FISH_REEL_FULL) starts here when the fish is hooked. */
export const FISH_REEL_START = 30;
export const FISH_REEL_FULL = 100;
/** The box: how hard holding pushes it right and how hard it falls left (units/s^2), a tap's kick (units/s), the slowdown per second, the top speed (units/s) and how much of its speed a wall gives back. */
export const FISH_THRUST = 300;
export const FISH_GRAVITY = 170;
export const FISH_TAP_KICK = 24;
export const FISH_BOX_DRAG = 1.1;
export const FISH_BOX_MAX_SPEED = 80;
export const FISH_BOX_BOUNCE = 0.25;
/** The width of the catch box with the basic rod, bar units (a better rod adds boxBonus and makes it fall slower: gravityScale). */
export const FISH_BOX_BASE = 26;
/**
 * FISH-2 (owner 19 Nov: no more one tempo; a big or rare fish is really hard without upgrades).
 * The fish swims in SEGMENTS; each new segment is one of three moods, rolled by rank:
 *   swim  : to a new target at speed x 0.75..1 (the segment lasts turnMin..turnMax ms or until it arrives),
 *   burst : a sudden dash at speed x burstMul (chance `burst`),
 *   pause : it hovers in place for pauseMin..pauseMax ms (chance `pause`), then sets off again.
 * While moving it may JINK (reverse at once, chance `jink` per second). gain / drain: how fast the
 * catch bar fills while the fish is in the box and drains while it is out (per second).
 * Common: slow, calm, long pauses, no bursts. Legendary: fast, short pauses, many bursts and jinks.
 */
export const FISH_REEL = {
  // F4 (22 Dec): a common fish is SHORT (gain 22 -> 34, drain 8 -> 6, speed 16 -> 14): 3 to 5 s for most players (was 4.5 to 8, slow players over 10).
  common: { speed: 14, turnMin: 1600, turnMax: 3000, burst: 0, burstMul: 1, pause: 0.3, pauseMin: 600, pauseMax: 1400, jink: 0, gain: 34, drain: 6 },
  rare: { speed: 23, turnMin: 1100, turnMax: 2200, burst: 0.15, burstMul: 2, pause: 0.25, pauseMin: 400, pauseMax: 1000, jink: 0.12, gain: 20, drain: 10 },
  ultra_rare: { speed: 32, turnMin: 800, turnMax: 1600, burst: 0.25, burstMul: 2.4, pause: 0.2, pauseMin: 300, pauseMax: 800, jink: 0.35, gain: 17, drain: 17 },
  legendary: { speed: 44, turnMin: 500, turnMax: 1100, burst: 0.4, burstMul: 3, pause: 0.12, pauseMin: 200, pauseMax: 500, jink: 0.7, gain: 14, drain: 24 },
} as const;
/** FISH-1: how fast the fish speeds up and slows down while it swims (units/s^2, by rank): it turns smoothly, never at once. */
export const FISH_SWIM_ACCEL = { common: 70, rare: 130, ultra_rare: 240, legendary: 420 } as const;
/** FISH-2: a fish at the top of its size range (fish.json minCm..maxCm) is this much stronger (speed and drain x 1 + this); the smallest x 1. Things have no size (x 1). */
export const FISH_SIZE_POWER = 0.2;
/** FISH-1: in the last FISH_NIBBLE_MS before the bite the fish nibbles 2 to 3 times (a gap of min to max ms between nibbles; a nibble pulse lasts FISH_NIBBLE_PULSE_MS). */
export const FISH_NIBBLE_MS = 1800;
export const FISH_NIBBLE_GAP_MIN_MS = 350;
export const FISH_NIBBLE_GAP_MAX_MS = 700;
export const FISH_NIBBLE_PULSE_MS = 250;
/** A reel that lasts longer than this is lost (the fish gets away), ms. A safety limit. */
export const FISH_REEL_MAX_MS = 45_000;
/**
 * F1 + F2 FISHING DEPTH (owner 14 Dec, docs/PLAN-DEPTH-14DEC.md; shared/src/fishSpots.ts). ONE kill switch for both slices: false = the
 * lake fishes exactly as before (no hot spots, no depth favour, no perfect strike, no streak). No SAVE data: spots follow the clock,
 * the streak lives in the running API only. Every number below: PROPOSAL (OWNER OPEN).
 */
export const FISH_DEPTH_ENABLED = true;
/** F1: hot spots move to new places every FISH_SPOT_SLOT_MS (the same for everyone: a pure function of the time). PROPOSAL (OWNER OPEN). */
export const FISH_SPOT_SLOT_MS = 10 * 60_000;
/** F1: a bobber within this many px of a hot spot's middle is IN it. PROPOSAL (OWNER OPEN). */
export const FISH_SPOT_RADIUS_PX = 34;
/** F1: in a hot spot the bite wait is multiplied by this (shorter). PROPOSAL (OWNER OPEN; gate: balanceFishSpots FISH_DEPTH_RATE_CAP). */
export const FISH_SPOT_WAIT_MULT = 0.8;
/** F1: in a hot spot its featured fish weighs this many times more WITHIN its rank (rank odds never change: same gems). PROPOSAL (OWNER OPEN). */
export const FISH_SPOT_FEATURE_MULT = 5;
/** F1: water whose terrain level (lakeLayout terrainAt) is at least this is DEEP (the navy middle of the pond), less is SHALLOW. */
export const FISH_DEEP_LEVEL = 2.5;
/** F1: fish of the depth's favoured families weigh this many times more WITHIN their rank (shallow: pond; deep: river and deep). PROPOSAL (OWNER OPEN). */
export const FISH_DEPTH_FAVOUR = 2.5;
/** F2: a hook within this many ms of the bobber going under is a PERFECT strike (plan 200; +50 for the one frame + one tick the dip
 *  reaches the screen late). PROPOSAL (OWNER OPEN). */
export const FISH_PERFECT_MS = 250;
/** F2: a perfect strike starts the catch bar here (a plain hook: FISH_REEL_START 30; plan 45, lowered to 40 for the rate gate). PROPOSAL (OWNER OPEN). */
export const FISH_PERFECT_START = 40;
/** F2: this many lake catches in a row (no miss, escape or early pull) make the NEXT bite wait FISH_STREAK_WAIT_MULT as long; the
 *  streak then starts again. PROPOSAL (OWNER OPEN). */
export const FISH_STREAK_N = 3;
export const FISH_STREAK_WAIT_MULT = 0.5;
/**
 * D3 / F3 FISH FIGHT STYLES (owner 14 Dec, docs/PLAN-DEPTH-14DEC.md F3; shared/src/fishFight.ts). Kill switch: false = every fish fights
 * as before (no style, no line tension, no snap). A fish's style comes from its family (fishFight.fightStyleOf): pond = HEAVY (slow,
 * long steady pulls up the bar), river = DARTING (quick short dashes either way), deep = DIVING (hovers, then plunges to the bottom).
 * During a STRAIN move (pull / dash / dive) holding the box strains the line: the tension rises; let go and it eases. Full tension =
 * the line SNAPS (the fish escapes). The line colour is the tension; no new meter. Every number: PROPOSAL (manager, owner agreed).
 */
export const FISH_FIGHT_ENABLED = true;
/**
 * Per style: swim tempo (speedMul, accelMul), pauses (pauseMul) and jinks (jinkMul x the rank's, + jinkAdd per s); the strain move's
 * chance per segment (strain + the rank's burst x rankStrain), speed (strainMul x the rank speed), time (strainMin..strainMax ms) and
 * how fast holding through it strains the line (rise, tension per s). DIVE: from the bottom it SURGES back up the bar at surge x the rank speed.
 */
export const FISH_FIGHT = {
  heavy: { speedMul: 0.7, accelMul: 0.55, pauseMul: 1.2, jinkMul: 0, jinkAdd: 0, strain: 0.4, rankStrain: 0.5, strainMul: 0.95, strainMin: 1600, strainMax: 2400, rise: 0.62, surge: 0 },
  dart: { speedMul: 1.1, accelMul: 1.7, pauseMul: 0.8, jinkMul: 1.6, jinkAdd: 0.2, strain: 0.38, rankStrain: 0.6, strainMul: 3, strainMin: 250, strainMax: 450, rise: 1.3, surge: 0 },
  dive: { speedMul: 0.85, accelMul: 1.3, pauseMul: 1.1, jinkMul: 0.4, jinkAdd: 0, strain: 0.12, rankStrain: 0.8, strainMul: 2.2, strainMin: 1000, strainMax: 1300, rise: 1.5, surge: 0.7 },
} as const;
/** D3: the tension rise x this by rank (a rarer fish strains the line harder). PROPOSAL. */
export const FISH_TENSION_RANK = { common: 0.55, rare: 0.9, ultra_rare: 1, legendary: 1.4 } as const;
/** D3: the tension eases this much per s when the box is let go, and this much while held outside a strain move. PROPOSAL. */
export const FISH_TENSION_EASE = 1.5;
export const FISH_TENSION_EASE_HELD = 0.35;
/** D3 LET IT RUN: while the box is let go during a strain move the catch bar drains only this share as fast (a slack line). PROPOSAL. */
export const FISH_SLACK_DRAIN = 0.5;
/** D3: a TAP during a strain move strains the line as much as this many s of holding. PROPOSAL. */
export const FISH_TAP_STRAIN_S = 0.12;
// ---------- Effects (outdoors rework C13/C15; the shared FX_* numbers are in dungeon.ts) ----------
/** Tree crowns sway this many px at most (whole px, off with reduce effects), and a hit puffs this many leaves. */
export const FX_TREE_SWAY_PX = 1;
export const FX_LEAF_PUFF = 5;
/** C13: fishing and tree juice (look only, never rules). The reel shows "draining" when the catch bar is under this fraction of full and falling. */
export const FX_REEL_DRAIN_FRACTION = 0.15;
/** Wait nibbles: a dip of the bobber may start in every window of FX_NIBBLE_EVERY_MS (chance FX_NIBBLE_CHANCE), lasts FX_NIBBLE_MS. Cosmetic: the real bite is fishing.ts. */
export const FX_NIBBLE_EVERY_MS = 1800;
export const FX_NIBBLE_CHANCE = 0.45;
export const FX_NIBBLE_MS = 160;
/** The cast: the bobber flies from the rod to the water in FX_CAST_MS (arc FX_CAST_ARC_PX high). */
export const FX_CAST_MS = 360;
export const FX_CAST_ARC_PX = 26;
/** A bite: the bobber dunks and the "!" pops in this long, ms. */
export const FX_BITE_MS = 260;
/** Ring ripples on the water live this long, ms. */
export const FX_RING_MS = 700;
/** The catch: the fish flies to the avatar in FX_CATCH_FLY_MS, then is held up for FX_CATCH_HOLD_MS. */
export const FX_CATCH_FLY_MS = 500;
export const FX_CATCH_HOLD_MS = 600;
export const FX_CATCH_ARC_PX = 30;
/** A lost fish: the line goes slack and the bobber shakes this long, ms. */
export const FX_SLACK_MS = 450;
/** The catch flash (ultra rare, legendary), ms. */
export const FX_CATCH_FLASH_MS = 500;

// ---------- Lakeside ambient life (outdoors rework C15; look only) ----------
/** Grass and shore decor: how many spots decorSpots asks for, the least distance between two (px) and from a tree, a bush, the pier, the water edge, the door zone and the start (px). */
export const LAKE_DECOR_COUNT = 34;
export const LAKE_DECOR_GAP_PX = 18;
export const LAKE_DECOR_TREE_PX = 30;
export const LAKE_DECOR_BUSH_PX = 22;
export const LAKE_DECOR_PIER_PX = 14;
export const LAKE_DECOR_GRASS_EDGE_PX = 14;
export const LAKE_DECOR_DOOR_PAD_PX = 32;
export const LAKE_DECOR_START_PX = 40;
/** Ambient caps. */
export const LAKE_BIRDS = 2;
export const LAKE_BUTTERFLIES = 3;
export const LAKE_FISH_SHADOWS = 4;
export const LAKE_FALLING_LEAVES = 4;
/** A perched bird flies off when the avatar is within this many px, and comes back after a wait between the two times (ms) once the avatar is away. */
export const LAKE_BIRD_FLEE_PX = 80;
export const LAKE_BIRD_RETURN_MIN_MS = 8000;
export const LAKE_BIRD_RETURN_MAX_MS = 16000;
export const LAKE_BIRD_SPEED = 90;
/** Fish shadows drift at this speed (px/s); a cast within LAKE_FISH_FLEE_PX scares them for LAKE_FISH_FLEE_MS at LAKE_FISH_FLEE_SPEED. */
export const LAKE_FISH_SPEED = 10;
export const LAKE_FISH_FLEE_PX = 90;
export const LAKE_FISH_FLEE_MS = 1200;
export const LAKE_FISH_FLEE_SPEED = 70;
/** A falling leaf takes this long (ms) to fall this far (px) from a tree crown, and a leaf waits up to LAKE_LEAF_GAP_MS between falls. */
export const LAKE_LEAF_FALL_MS = 3200;
export const LAKE_LEAF_FALL_PX = 56;
export const LAKE_LEAF_GAP_MS = 6000;
/** L2e TOWN PARK slice 1 (docs/PLAN-TOWN-PARK.md): the lakeside is dressed as the town park and its west road on the castle square walks
 * there (and its south gate back). Kill switch; `?park=0` / `?park=1` per page (townPark.ts parkOnOf). Rules and save data unchanged. */
export const TOWN_PARK_ENABLED = true;
/** The park's name where the lakeside was called 'Lake and woods' (Travel pin, ribbon, cards) while the park is on. */
export const TOWN_PARK_NAME = 'Park';
/** F-E THE ONE THAT GOT AWAY (fishEscape.ts, display only): an escaped fish whose size is at least this far up its species' range
 *  (0..1) is called 'a big one'. */
export const FISH_BIG_ESCAPE_T = 0.7;
/** BAIT KEPT (fishEscape.ts): a baited lake cast that was hooked PERFECTLY and then escaped gives the bait dish back (ledger 'fish').
 *  Kill switch. It only returns what the cast used, never adds: gems per hour can only fall short of a catch. */
export const FISH_BAIT_KEPT_ENABLED = true;
/** F-C THE WEEKLY WEIGH-IN (weighIn.ts, RESEARCH-PIXELWORLDS-NETHER-FISH-MINE F-C, solo first): each week (Monday 00:00 UTC) one target
 *  species of the lake's common and rare fish (the same for everyone); your heaviest of the week is weighed in when you land it. Three
 *  fixed marks (a share of the species' size range, 0..1) each pay their prize ONCE a week: items only, NEVER gems or gold, no entry
 *  ticket, no ranking. Kill switch. PROPOSAL, OWNER OPEN: the shares and the prizes. */
export const WEIGH_IN_ENABLED = true;
export const WEIGH_IN_MARKS: readonly { id: 'bronze' | 'silver' | 'gold'; share: number; materials?: Readonly<Record<string, number>>; furniture?: string }[] = [
  { id: 'bronze', share: 0.4, materials: { grilled_perch: 2 } },
  { id: 'silver', share: 0.7, furniture: 'fishing_net' },
  { id: 'gold', share: 0.9, furniture: 'mounted_fish' },
];
