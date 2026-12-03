// THE CASTLE SQUARE (docs/PLAN-CASTLE-SQUARE.md, owner L3 3 Dec): market stalls with NPC sellers. CS1 = the square + 2 open stalls,
// behind a flag (default OFF; ?square=1 or Settings > Debug turns it on for this device). Numbers are PROPOSALS from the plan.

/** The square is on the Travel map (CS1). Off until the owner has seen it. */
export const CASTLE_SQUARE_ENABLED = false;
/** CS4: the menu Shop shows packs only (the stalls sell the rest). Off. */
export const SHOP_PACKS_ONLY = false;
/** Goods on a stall's front table (CS1: the first ones of its list; CS2: a weekly rotation). */
export const SQUARE_FRONT_TABLE = 6;
/** Townsfolk browsing at once (CS2). */
export const SQUARE_FOLK_MAX = 6;
/** Draw-call budget of the square scene on a phone (measured with ?stats, NOTES CASTLE SQUARE CS1). */
export const SQUARE_DRAW_CALL_MAX = 120;
/** The square in cells (a fixed data room, not buildable, never saved). */
export const SQUARE_W = 22;
export const SQUARE_H = 14;
/** The square's public room id (below 0 like the Grand Hotel's; never in GameState.rooms). */
export const SQUARE_ROOM_ID = -100;
/** The slice whose stalls are open; later stalls stand covered ("setting up"). */
export const SQUARE_OPEN_SLICE = 5;
/** CS5 THE ODD SHELF: goods on Pim's weekly shelf (picked from the other stalls' lists; a spotlight only, normal prices). */
export const ODD_SHELF_SIZE = 6;
/** CS3 (RESEARCH-NEXT-BUILDS-3DEC Q4): at most this many FIXED rows ("Always here") at a stall that lists them; plus ONE weekly row. */
export const SQUARE_FIXED_MAX = 8;
/** CS3 SOFT CAP (Q4, OWNER OPEN: it meets plan rule 1.4.2 "no amounts on hand"): one player buys at most this many of ONE piece or pack a
 * UTC day (counted from the ledger; resets 00:00 UTC). Basics (seeds, blocks, potions) and one-time goods (hats, styles) never cap. */
export const SQUARE_DAY_CAP = 20;
/** OWNER 3 Dec: "No limits on buying things": the day cap is OFF (the counting stays for a later switch). */
export const SQUARE_DAY_CAP_ENABLED = false;
/** The panel names what is left today only from this many down (no number on screen before that). */
export const SQUARE_CAP_SHOW_AT = 5;
