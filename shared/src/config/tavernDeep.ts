// K1 THE TAVERN COMES ALIVE, slices 1 and 2 (docs/PLAN-TAVERN-DEEP.md; owner 30 Nov, docs/OWNER-DECISIONS.md Q1 + Q2 = the recommendation).
// The HOUSE BONUS: menu variety and seat comfort add whole gems to every sale, capped by a share of the price. All numbers tunable.

/** Slice 1 MENU VARIETY: this many different things (menu families) on the menu pay nothing extra ... */
export const MENU_BREADTH_FREE = 2;
/** ... every further different thing adds this many gems per sale ... */
export const MENU_BREADTH_PER = 1;
/** ... up to this many gems per sale. */
export const MENU_BREADTH_MAX = 3;

/** The house bonus (variety + seat) of one sale is at most this share of the price (rounded down) ... */
export const HOUSE_BONUS_PRICE_SHARE = 0.2;
/** ... but the cap is never under this many gems (a 9-gem ale may still get +1). */
export const HOUSE_BONUS_MIN_CAP = 1;

/** Slice 2 SEAT COMFORT: decor within this many cells (a square, piece footprint edge to the seat point) makes a seat comfier. */
export const COMFORT_RADIUS_CELLS = 3;
/** A seat with at least this comfort score is Cosy ... */
export const COMFORT_COSY = 8;
/** ... and at least this score Lovely (the player-facing word for the owner's "pretty"). */
export const COMFORT_LOVELY = 16;
/** Gems per sale by seat tier: Plain, Cosy, Lovely. */
export const COMFORT_GEMS = [0, 1, 2] as const;
/** A group picks the comfiest free table that fits it with this chance (only when the tables differ; else the old random pick). */
export const COMFORT_PREFER_CHANCE = 0.5;

/** Appeal and comfort: the first this many copies of one decor type count in full, every further copy half of the one before (was a hard cap of 3). */
export const APPEAL_FULL_COPIES = 1;

/** balance.ts: the typical raw house bonus (variety + seat, before the price cap) a stage earns per sale. The first hour uses 0. */
export const HOUSE_BONUS_ASSUMED = { new: 1, level3: 3, level8: 4 } as const;
/** balance.ts: the best case raw house bonus (full variety + a Lovely seat) the gates must also pass. */
export const HOUSE_BONUS_BEST = MENU_BREADTH_MAX + COMFORT_GEMS[COMFORT_GEMS.length - 1]!;
