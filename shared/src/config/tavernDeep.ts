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

// K1 slice 3 THE TAVERN NIGHT (docs/PLAN-TAVERN-DEEP.md slice 3, PLAN-NEXT-SLICES 1; owner 30 Nov Q3 = the recommendation: 6 min, x2, 20 min rest,
// NO extra money and no card reward). tavernNight.ts. All numbers tunable.
/** How long a night (the rush) lasts, ms. The clock runs only while the player is in the tavern. */
export const NIGHT_MS = 360_000;
/** The final part of the night: "Last round!", no new groups, finishing guests may order once more. */
export const NIGHT_LAST_ROUND_MS = 60_000;
/** Guests come this many times as often during a night (the arrival interval is divided by it). GUEST_MAX stays. */
export const NIGHT_ARRIVAL_MULT = 2;
/** The bell rests this long after a night STARTS before it can be rung again (20 min). */
export const NIGHT_REST_MS = 1_200_000;
/** In the last round a table guest who finishes orders once more with this chance (real stock, normal prices). */
export const NIGHT_SECOND_ORDER_CHANCE = 0.5;

// K1 slice 4 THE TAVERN RENOWN LADDER (docs/PLAN-TAVERN-DEEP.md slice 4, PLAN-NEXT-SLICES 2; owner 30 Nov Q4 = the recommendation: 6 ranks, NO money rewards,
// guest limit 9 at rank 3 and 10 at rank 5, gifts are real furniture items). renown.ts, ranks in shared/data/renown.json. All numbers tunable.
/** Renown for every guest served (a table hand-over or a bar hand-over) ... */
export const RENOWN_BASE = 10;
/** ... plus this per seat-comfort tier (Plain 0, Cosy 1, Lovely 2) of the guest's seat ... */
export const RENOWN_PER_SEAT_TIER = 2;
/** ... plus this for a perfect pour (the menu-variety bonus 0..3, uncapped, is added as is). */
export const RENOWN_PERFECT = 2;
/** SAVE 49 backfill: an old save gets this much renown per past 'tavern' ledger entry (live + folded) ... */
export const RENOWN_BACKFILL_PER = 10;
/** ... at most this much (rank 2; the gifts of reached ranks wait to be collected). */
export const RENOWN_BACKFILL_MAX = 600;
