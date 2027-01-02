// Every constant and number from the brief (CLAUDE.md). Code reads numbers from here only.
// The numbers live by topic in shared/src/config/*.ts and are re-exported here, so every import keeps working.
// The tavern numbers (step 9t) stay in this file.

export * from './config/world.ts';
export * from './config/economy.ts';
export * from './config/dungeon.ts';
export * from './config/farm.ts';
export * from './config/farmCare.ts';
export * from './config/lakeside.ts';
export * from './config/mine.ts';
export * from './config/clientInput.ts';
export * from './config/player.ts';
export * from './config/atmosphere.ts';
export * from './config/blocks.ts';
export * from './config/packs.ts';
export * from './config/ripen.ts';
export * from './config/home.ts';
export * from './config/dog.ts';
export * from './config/drops.ts';
export * from './config/guideV2.ts';
export * from './config/tavernDeep.ts';
export * from './config/guestRamp.ts';
export * from './config/pace.ts';
export * from './config/houseCheer.ts';
export * from './config/tavernTidy.ts';
export * from './config/realm.ts';
export * from './config/realmForage.ts';
export * from './config/realmLife.ts';
export * from './config/showpieces.ts';
export * from './config/realmWild.ts';
export * from './config/realmTrees.ts';
export * from './config/realmWater.ts';
export * from './config/landCourse.ts';
export * from './config/claw.ts';
export * from './config/chat.ts';
export * from './config/trade.ts';
export * from './config/away.ts';
export * from './config/startBar.ts';
export * from './config/riddle.ts';
export * from './config/toys.ts';
export * from './config/events.ts';
export * from './config/carnival.ts';
export * from './config/woods.ts';
export * from './config/southBeach.ts';
export * from './config/sweep.ts';
export * from './config/bardBeat.ts';
export * from './config/bardVisit.ts';
export * from './config/wishGroup.ts';
export * from './config/dodge.ts';
export * from './config/newMobs.ts';
export * from './config/bench.ts';
export * from './config/dailyCrypt.ts';
export * from './config/cryptLife.ts';
export * from './config/foeMoves.ts';
export * from './config/moreMobs.ts';
export * from './config/mineBugs.ts';
export * from './config/libraryFoes.ts';
export * from './config/duos.ts';
export * from './config/cryptVariety.ts';


// ---------- The tavern (step 9t) ----------
/**
 * What a new tavern starts with besides the bar (OWNER 22 DEC: "you start of course with 1 table and a chair", "cosy, my own place"): the dining
 * table with ONE chair, the brewing barrel, the stove, and a bench and a rug by the hearth (no table there: not a guest seat). The full tavern is
 * what the player builds: every chair or stool he buys is a seat, more seats = more guests = more income. `key` is the spot in the shop shape's
 * shopStart (roomShapes.json, the bar pieces are there too: bar .. bar_end); x and y here are the square tavern's. The old opening set (four
 * chairs, two bar stools) is TAVERN_FULL_ITEMS: older saves keep it. Pieces with a spot only on some shapes are left out elsewhere.
 */
export const TAVERN_START_ITEMS = [
  // OB-2 (21 Nov): the bar is one row higher (the annex's bottom row, in line with the back wall), the dining group follows, the stove sits far from the taps.
  { key: 'table', typeId: 'table', x: 192, y: 320, facing: 'down' },
  { key: 'chair_left', typeId: 'chair', x: 144, y: 320, facing: 'right' },
  { key: 'brewing_barrel', typeId: 'brewing_barrel', x: 144, y: 96, facing: 'down' },
  { key: 'stove', typeId: 'stove', x: 320, y: 96, facing: 'down' },
  { key: 'hearth_rug', typeId: 'rug', x: 80, y: 448, facing: 'down' },
  { key: 'hearth_bench', typeId: 'bench', x: 64, y: 480, facing: 'up' },
] as const;
/** The opening set of a tavern made before 22 Dec 2026 (furnishInn recognises an untouched one; 'Rearrange for me' puts its pieces on these spots). */
export const TAVERN_FULL_ITEMS = [
  // OB-2 (21 Nov): the bar is one row higher (the annex's bottom row, in line with the back wall), the dining group follows, the stove sits far from the taps.
  { key: 'table', typeId: 'table', x: 192, y: 320, facing: 'down' },
  { key: 'chair_left', typeId: 'chair', x: 144, y: 320, facing: 'right' },
  { key: 'chair_right', typeId: 'chair', x: 240, y: 320, facing: 'left' },
  { key: 'chair_back', typeId: 'chair', x: 176, y: 288, facing: 'down' },
  // OP-1 (owner 17 Dec, "everything must be perfect in a starter tavern"): no pinwheel. The two side chairs sit centred on the table's ends and the
  // other two side by side behind it, one per table cell, facing the camera; the key 'chair_front' stays (saves, rearrange) but it is the back right chair.
  { key: 'chair_front', typeId: 'chair', x: 208, y: 288, facing: 'down' },
  { key: 'bar_stool_1', typeId: 'bar_stool', x: 272, y: 224, facing: 'up' },
  { key: 'bar_stool_2', typeId: 'bar_stool', x: 304, y: 224, facing: 'up' },
  { key: 'brewing_barrel', typeId: 'brewing_barrel', x: 144, y: 96, facing: 'down' },
  { key: 'stove', typeId: 'stove', x: 320, y: 96, facing: 'down' },
] as const;
/** MODULAR BAR (19 Nov): a new tavern's bar is this many one-cell 'bar' pieces in a row (facing down) when its shape has no bar..bar_end spots: the register on the first, the tap stand on the third. */
export const TAVERN_START_BAR_PIECES = 6;
/**
 * LEGACY (migration 23 -> 24, addBarFittings): what went ON the old 3-cell counter, as dx from its anchor. A new tavern puts the register on the first bar
 * piece and the tap stand on the shape's shopStart tap_stand piece instead.
 */
export const TAVERN_START_RIDERS = [
  { typeId: 'register', dx: -32 },
  { typeId: 'tap_stand', dx: 0 },
] as const;
/** The drink that is ready in the start barrel (a new game starts with these mugs loaded on the first tap, step T1). */
export const TAVERN_START_DRINK = 'root_ale' as const;
/** The early dish a new tavern has on its menu (the stove cooks it in 20 s from one turnip, step S3). */
export const TAVERN_START_DISH = 'roasted_turnip' as const;
/** A group of guests comes every this many ms * 100 / (100 + appeal), like customers. */
export const GUEST_BASE_INTERVAL_MS = 45_000;
/** Owner 4 Dec: guests only arrive while something can be served now or soon (serveReady.ts); else the guest clock waits. TavernWorld.waitForMenu overrides it (tests). */
export const GUESTS_WAIT_FOR_MENU = true;
/** The first guest of a new game comes after this delay (29 Dec, was 8 s: he walks in while the frog says hello). */
export const FIRST_GUEST_DELAY_MS = 3_000;
/** Maximum base guests before skill and renown bonuses. */
export const GUEST_MAX = 8;
/** How often guests come alone, as a pair, or as a group of 3 (weights). */
export const GUEST_GROUP_WEIGHTS = [5, 4, 2, 1] as const;
/** The members of a group wait outside the door this far behind each other, px (GW-1: at least a body width, was 16). */
export const GUEST_GROUP_GAP_PX = 32;
/** OWN-4 (b): the members of a pair or group come in ONE BY ONE, this far apart (ms), so the door never shows a batch. The average guest rate is unchanged. */
export const GUEST_GROUP_STAGGER_MS = 4000;
/** GW-1 (13 Dec): a guest's body width on the floor, px (the 3D doll's head is about 0.7 units = 22 px): two standing or walking guests keep at least this far apart. */
export const GUEST_BODY_PX = 24;
/** GW-1: the door has two lanes, this far left and right of its middle: guests come IN on the right cell and go OUT on the left one, px. */
export const GUEST_DOOR_LANE_PX = 16;
/** GW-1: a guest walking behind another slows down over this distance before stopping at GUEST_BODY_PX, px. */
export const GUEST_FOLLOW_EASE_PX = 20;
/** GW-1: guests look this far ahead (px) and this long ahead (ms) for someone they would bump into. */
export const GUEST_LOOK_PX = 96;
export const GUEST_LOOK_MS = 900;
/** GW-1: a guest who gives way to someone walking straight at them steps this far aside, px. */
export const GUEST_SIDESTEP_PX = 28;
/**
 * A seat is a tavern seat when a table (a surface item, or the bar) is at most this far from the
 * seat's centre, px. On the 32 px cell grid (BG1) that is a stool on a cell right next to a table
 * cell (side by side, not diagonal): half a cell.
 */
export const GUEST_TABLE_NEAR_PX = 16;
/** The table spot of a seat lies this far inside the table's edge, px. */
export const TABLE_SPOT_INSET_PX = 8;
/** The avatar's errand (an order to a table, coins to take) counts as reachable when the walk ends this close to the spot, px. */
export const GUEST_SERVE_REACH_PX = 48;
/** A seat counts as reachable when the walk to it ends at most this far from it, px. */
export const GUEST_SEAT_REACH_PX = 48;
/** A seated guest orders after this long, ms. */
export const GUEST_ORDER_AFTER_MIN_MS = 3000;
export const GUEST_ORDER_AFTER_MAX_MS = 6000;
/** A tap on a brewing barrel acts at once when the avatar is this close (px) to its centre; else the avatar walks next to it first. */
export const BARREL_REACH_PX = 64;
/** A tap on a keg rack acts at once when the avatar is this close (px) to its centre; else the avatar walks next to it first (step K2b). */
export const CASK_REACH_PX = 64;
/** A guest waits this long for the order (only while the player is in the tavern), then leaves unhappy. */
export const GUEST_PATIENCE_MS = 90_000;
/** With this much patience left the guest calls for the order once. */
export const GUEST_PATIENCE_WARN_MS = 35_000;
/** CR7 (cold reader 8 Dec): the first guests of a new tavern never run out of patience until the player has served this many (firstGuests.ts). */
export const FIRST_GUESTS_PATIENT = 3;
/** CR7: a tavern with at least this much renown is past its first guests (old saves from before the served counts; 3 serves give 30+). */
export const FIRST_GUESTS_RENOWN = 30;
/** LS3 (live smoke 8 Dec): the very first guest of a new tavern (nothing served yet) orders within this many ms of sitting down (not 3 to 6 s): the guide waits for it. */
export const FIRST_ORDER_AFTER_MS = 1_000;
/** When the tavern's appeal is at least REMARK_APPEAL_MIN, small talk at the table is a remark about the room ("What a lovely tavern!") with this chance. */
export const GUEST_ROOM_REMARK_CHANCE = 0.3;
/** A guest eats or drinks for this long, ms. */
export const GUEST_EAT_MIN_MS = 20_000;
export const GUEST_EAT_MAX_MS = 40_000;
/** The very first guest of a new tavern drinks at most this long (29 Dec): the first gems a guest pays come while the player still looks. */
export const FIRST_GUEST_EAT_MS = 8_000;
/** A sip or a bite every this many ms while eating. */
export const GUEST_SIP_MIN_MS = 3000;
export const GUEST_SIP_MAX_MS = 7000;
/** Guests who find no free seat stand around this long, then leave. */
export const GUEST_NO_SEAT_MS = 3500;
/** Guests at an empty menu sit and talk this long, then leave. */
export const GUEST_NO_MENU_MIN_MS = 8000;
export const GUEST_NO_MENU_MAX_MS = 15_000;
/** A guest who finds everything too expensive leaves after this long (the face shows meanwhile). */
export const GUEST_REFUSE_MS = 2500;
/** A seated guest may say something every this many ms. */
export const GUEST_TALK_MIN_MS = 6000;
export const GUEST_TALK_MAX_MS = 14_000;
/** The player's taps on guests queue up: at most this many orders wait to be carried. */
export const SERVE_QUEUE_MAX = 3;
/** COD-1: the waiter's tray carries at most this many poured mugs (or dishes) at once; one pour is one mug. */
export const TRAY_MAX = 3;
/**
 * TF (docs/PLAN-TAVERN-FLOW.md): BAR GUESTS stand at the bar and are served by hand-over. ON since 19 Nov (owner go; the client draws them, TF-6, balance gate TF-9 green):
 * every number below is a PROPOSAL of the plan (section 3.3), none is a ranked or balance number. TavernWorld.barGuests overrides this flag (tests).
 */
export const BAR_GUESTS_ENABLED = false;
/** TF: base chance that a single guest (with seats and bar spots free) takes the bar. +0.1 per extra free spot, -0.05 per free seat, clamped to BAR_CHANCE_MIN..BAR_CHANCE_MAX. */
export const BAR_BASE = 0.35;
export const BAR_CHANCE_MIN = 0.1;
export const BAR_CHANCE_MAX = 0.8;
/** TF: a guest who wants a dish prefers a table: this much off the bar chance. */
export const BAR_DISH_TABLE_SHIFT = 0.3;
/** TF: at most this many bar spots per tavern (GUEST_MAX 8 holds). */
export const BAR_SPOTS_MAX = 8;
/** RUN 11: bar guests keep this many free cells between each other (a spot this close to a held one is not free; 1 = never side by side). Not a ranked number. */
export const BAR_SPOT_GAP = 1;
/** TF: a bar guest waits this long for the drink (a table guest GUEST_PATIENCE_MS) and calls out at the warn mark. */
export const BAR_PATIENCE_MS = 60_000;
export const BAR_PATIENCE_WARN_MS = 25_000;
/** TF: a bar guest drinks on the spot this long. */
export const BAR_DRINK_MIN_MS = 6_000;
export const BAR_DRINK_MAX_MS = 10_000;
/** TF: a bar guest also tips BAR_SPEED_TIP_RATE of the price when served within BAR_SPEED_TIP_MS of ordering. */
export const BAR_SPEED_TIP_RATE = 0.05;
export const BAR_SPEED_TIP_MS = 20_000;
/** TF-9 (balance model only): the share of guests the economy simulation assumes take the bar when bar guests are on (the plan's PROPOSAL: about 30% of single guests). */
export const BAR_SHARE_ASSUMED = 0.3;
/** While the player is elsewhere (or the game is closed) at most this many guests sit with an open order. */
export const AWAY_ORDERS_MAX = 3;
/** The menu panel shows this many last prices paid per drink or dish. */
export const MENU_HISTORY_LENGTH = 5;
/** The face of a fair price: the guest with the middle tolerance of CUSTOMER_TOLERANCE_MIN..MAX. */
export const MENU_FACE_TOLERANCE = 1.1;


// ---------- The bar with taps and the kitchen (step T1) ----------
/** Taps on one tap stand. */
export const TAP_SLOTS = 2;
/** Most mugs one tap holds. */
export const TAP_CAP = 12;
/** 3e FOOD STASH: slots in one stash piece (the serving hatch); each holds plates of ONE cooked dish. */
export const STASH_SLOTS = 4;
/** 3e: most plates one stash slot holds. */
export const STASH_CAP = 6;
/** 3e REFILL LOOP: a tap or stash slot with this many or fewer left shows the low-stock marker on its piece (owner: "e.g. at 2 left"). */
export const REFILL_LOW_AT = 2;
/** Pouring a mug at the taps takes this long, ms (then the avatar carries it). */
export const POUR_MS = 800;
/** A prep table inside the kitchen zone, cell-adjacent to a stove, adds this many dishes to its batch; at most `max` in all. */
export const PREP_BONUS = { perTable: 1, max: 2 } as const;

// ---------- Hands-on pouring (step G2) ----------
/** Holding the tap fills the mug in this many ms (long enough to see the level and the green window; POUR_MS stays the old automatic pour). */
export const POUR_FULL_MS = 1000; // OB-1 (21 Nov): was 1400, faster pour (owner to confirm)
/** OB-1 (21 Nov): the phone CONTEXT BUTTON above the hotbar (Pour / Serve / Collect...) is off; the guest, its chip and E still serve. */
export const CONTEXT_BUTTON_ENABLED = false;
/** OB-1: while a pour waits the WHOLE screen is the pour press; a press away from the stand shorter than this is a stray tap, not a pour. */
export const POUR_AWAY_TAP_MS = 180;
/** Safety cap: a hold longer than this ends by itself (a stuck press never pours for ever). */
export const POUR_HOLD_CAP_MS = 4000;
/** Releasing with the fill between these fractions of full is a perfect pour (forgiving window). */
export const POUR_PERFECT_RANGE = [0.85, 1.15] as const;
/** The mug overflows at this fraction; holding longer changes nothing. */
export const POUR_MAX_FILL = 1.4;
/** A perfect pour adds this share of the order's price to the coins (at least 1 gold). Missing it only loses the bonus. */
export const POUR_TIP_RATE = 0.1;
/** COD-1 (a): the follow camera glides to the avatar with this time constant, ms (smaller = tighter). */
export const CAMERA_FOLLOW_TAU_MS = 220;
/** OWN-4: the camera eases back to the avatar over this long when the pan pause ends (no jump). */
export const CAMERA_FOLLOW_EASE_MS = 350;
/** OWN-4: a shown guest is only snapped to the model when it is farther than this (a slow frame must not teleport it). */
export const GUEST_RESYNC_PX = 48;
/** The follow camera stops gliding when it is this close to its target, px (the final snap to whole device px follows in the redraw). */
export const CAMERA_FOLLOW_EPS_PX = 0.25;

/**
 * DOOR TAP AREA (owner bug 19 Nov 'all doors do nothing', 'it is too small'): a tap or hold-walk goal counts as an Inn door when it lies on the door's
 * arch (the doorway in the wall band, plus the sprite's frame beside it), on its 2 x 1 spot, or up to this many cells in FRONT of the spot.
 */
export const DOOR_TAP_FRONT_CELLS = 1;
/** The door area also reaches this many cells beside the doorway on each side (a walk that ends against the wall next to the door takes the door). */
export const DOOR_TAP_SIDE_CELLS = 1;
/** After a door trip the avatar stands this many cells in front of the arrival spot (never inside the arch or the wall); the nearest free cell if blocked. */
export const DOOR_ARRIVE_CELLS = 1;
export * from './config/hotel.ts';
export * from './config/square.ts';
export * from './config/visitors.ts';
export * from './config/nameplates.ts';
export * from './config/bookCounts.ts';
export * from './config/trophies.ts';
export * from './config/showcase.ts';
export * from './config/pondCharm.ts';
export * from './config/staging.ts';
export * from './config/clothes.ts';
export * from './config/bigCatch.ts';
export * from './config/castle.ts';
export * from './config/fishShow.ts';
export * from './config/shrine.ts';
export * from './config/crypt3.ts';
export * from './config/runeGate.ts';
export * from './config/elders.ts';
export * from './config/cryptTiers.ts';
export * from './config/pitcher.ts';
export * from './config/snow.ts';
export * from './config/runTally.ts';
export * from './config/rodUpgrades.ts';
export * from './config/pickUpgrades.ts';
export * from './config/mineGear.ts';
export * from './config/jewels.ts';
export * from './config/dowsing.ts';
export * from './config/tools.ts';
export * from './config/surprise.ts';
export * from './config/worlds.ts';
export * from './config/recipes.ts';
export * from './config/fishMarket.ts';
