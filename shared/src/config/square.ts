// THE CASTLE SQUARE (docs/PLAN-CASTLE-SQUARE.md, owner L3 3 Dec): market stalls with NPC sellers. CS1 = the square + 2 open stalls,
// behind a flag (default OFF; ?square=1 or Settings > Debug turns it on for this device). Numbers are PROPOSALS from the plan.

/** The square is on the Travel map (CS1) and a NEW game starts on it (squareStart.ts). LIVE since owner 4 Dec ("just put the square live");
 * ?square=0 turns it off for one page (dev scripts that expect the tavern first). */
export const CASTLE_SQUARE_ENABLED = true;
/** CS4: the menu Shop shows packs only (the stalls sell the rest). Off. */
export const SHOP_PACKS_ONLY = false;
/** Goods on a stall's front table (CS1: the first ones of its list; CS2: a weekly rotation). */
export const SQUARE_FRONT_TABLE = 6;
/** Townsfolk browsing at once (CS2). */
export const SQUARE_FOLK_MAX = 6;
/** SQ9: the town crier calls when you are this close (px) and then at most once per PLAZA_CRIER_GAP_MS while you stay (informs only). */
export const PLAZA_CRIER_HEAR_PX = 6 * 32;
export const PLAZA_CRIER_GAP_MS = 30_000;
/** SQ9: the lamplighter lingers this long at each plaza lamp (ms); the hour table is read again this often (ms). */
export const PLAZA_LAMP_WAIT_MS = 2_600;
export const PLAZA_HOUR_CHECK_MS = 1_000;
/** Draw-call budget of the square scene on a phone (measured with ?stats, NOTES CASTLE SQUARE CS1). */
export const SQUARE_DRAW_CALL_MAX = 120;
/** The square in cells (a fixed data room, not buildable, never saved). TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): 22 x 14 grew to a walled town. */
export const SQUARE_W = 48;
export const SQUARE_H = 36;
/** The square's public room id (below 0 like the Grand Hotel's; never in GameState.rooms). */
export const SQUARE_ROOM_ID = -100;
/** The slice whose stalls are open; later stalls stand covered ("setting up"). */
export const SQUARE_OPEN_SLICE = 5;
/** CS5 THE ODD SHELF: goods on Pim's weekly shelf (picked from the other stalls' lists; a spotlight only, normal prices). */
export const ODD_SHELF_SIZE = 6;
/** CS3 (RESEARCH-NEXT-BUILDS-3DEC Q4): at most this many FIXED rows ("Always here") at a stall that lists them; plus ONE weekly row. */
export const SQUARE_FIXED_MAX = 9; // OWN WORLDS: three full rows of three at Chip & Chisel, the world lock last (it must never wait for a weekly turn)
/** CS3 SOFT CAP (Q4, OWNER OPEN: it meets plan rule 1.4.2 "no amounts on hand"): one player buys at most this many of ONE piece or pack a
 * UTC day (counted from the ledger; resets 00:00 UTC). Basics (seeds, blocks, potions) and one-time goods (hats, styles) never cap. */
export const SQUARE_DAY_CAP = 20;
/** OWNER 3 Dec: "No limits on buying things": the day cap is OFF (the counting stays for a later switch). */
export const SQUARE_DAY_CAP_ENABLED = false;
/** The panel names what is left today only from this many down (no number on screen before that). */
export const SQUARE_CAP_SHOW_AT = 5;
/** THE STARTING TOWN life (townLife.ts, townLines.json; looks only, no pay): a townsfolk says an idle line at this % of its stops. */
export const TOWN_IDLE_TALK_PCT = 35;
/** TOWN 19 DEC B: one idle line in this many fits the hour (townLines.json idleAt), when the square knows its plaza hour. */
export const TOWN_IDLE_AT_SHARE = 3;
/** Two townsfolk standing this close (px) may chat (one line each). */
export const TOWN_PAIR_RANGE_PX = 80;
/** A seller barks / a townsfolk waves when you come this close (px) after being farther away. */
export const TOWN_NOTICE_RANGE_PX = 96;
/** The same seller or townsfolk notices you again only after this long (ms). */
export const TOWN_NOTICE_COOLDOWN_MS = 40_000;
/** At most one notice on the whole square per this long (ms), so passing a row of stalls is not a choir. */
export const TOWN_NOTICE_GAP_MS = 5_000;
/** Speech bubbles on screen at once (each is one sprite = one draw call; SQUARE_DRAW_CALL_MAX). */
export const TOWN_BUBBLES_MAX = 3;
/** SQ2 MIN ZOOM (S-21): on the square the camera never zooms out so far that the screen spans more ground than the town wall plus this
 * many cells on each side (the town's longer side + 2 x this; the bare backdrop past the first ring stays off screen). */
export const SQUARE_ZOOM_RING_CELLS = 2;
/** SQ2 (S-21): the townsfolk's speech bubbles fade out when their text would draw smaller than this on screen (CSS px tall), i.e.
 * zoomed far out on a small screen (the zoom threshold of the plan, measured in what the eye sees). */
export const SQUARE_BUBBLE_TEXT_PX_MIN = 7;
/** SQ2 ARRIVALS SPREAD (ready for presence): players coming in by the arch stand on this many cells in a row, the middle one first. */
export const SQUARE_ARRIVAL_CELLS = 5;
