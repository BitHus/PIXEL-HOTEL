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
// CALM NIGHT (manager 17 Dec, owner delegated): the night keeps only the 90 s opening Tavern Rush. Kill switches (code kept):
/** The 45 s Mixed round (client tavern/mixedRound.ts): offer, invitation toast, chip, card row. */
export const MIXED_ROUND_ENABLED = false;
/** The three night goals (client tavern/nightGoals.ts): the bell line's "aim for" and the card's goal score. */
export const NIGHT_GOALS_ENABLED = false;
/** The rush rematch (hold OPEN / "Race again" after a finish or timeout; shared tavernRush.ts replayRush). */
export const RUSH_REMATCH_ENABLED = false;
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
/** 2.27 ON THE HOUSE (onTheHouse.ts; PROPOSAL values): renown one free mug to a seated guest gives ... */
export const HOUSE_ROUND_RENOWN = 1;
/** ... at most this many treats count per tavern night (more still cheer, no renown). */
export const HOUSE_ROUND_NIGHT_CAP = 3;
/** SAVE 49 backfill: an old save gets this much renown per past 'tavern' ledger entry (live + folded) ... */
export const RENOWN_BACKFILL_PER = 10;
/** ... at most this much (rank 2; the gifts of reached ranks wait to be collected). */
export const RENOWN_BACKFILL_MAX = 600;

// K1 slice 5 THE COMMISSION BOARD (docs/PLAN-TAVERN-DEEP.md slice 5; owner 30 Nov OWNER-DECISIONS Q10 = the recommendation: 3 requests, no deadline,
// +20% pay, day caps 20 / 50 / 70 gems). commissions.ts. All numbers tunable.
/** The renown rank (renown.ts) that opens the board. */
export const COMMISSION_FROM_RANK = 1;
/** Requests on the board at once. */
export const COMMISSION_SLOTS = 3;
/** A request pays this many times the base value of what it asks (rounded UP, so it never underpays). */
export const COMMISSION_PAY_MULT = 1.2;
/** A request asks for 1 to this many of one thing. */
export const COMMISSION_QTY_MAX = 2;
/** Renown for every item handed in. */
export const COMMISSION_RENOWN_PER_ITEM = 8;
/** At most this many hand-ins a day. */
export const COMMISSION_HANDINS_PER_DAY = 3;
/**
 * The day cap of commission gems by player level: [from level, cap], the highest matching row wins. SET BY THE TEST (owner Q10 "test it"):
 * the approved 20 / 50 / 70 fail the wallet gate in the worst case (the whole cap inside one mixed hour, counted as guest money, with
 * cravings and the best house bonus: 50.6 / 51.7 / 52.2% > 50%); the largest that pass with a margin are 12 / 25 / 30 (balance.ts
 * commissionWorstShare; the limits are about 14 / 30 / 35). OWNER OPEN: keep these, or count commissions as their own wallet source.
 */
export const COMMISSION_DAY_CAP: readonly (readonly [number, number])[] = [
  [1, 12],
  [3, 25],
  [8, 30],
];
/** Things made from RARE plain crops (pumpkin, glowcap) are asked from this player level; before it only common-crop things. */
export const COMMISSION_RARE_FROM_LEVEL = 5;

// K1 slice 6 WEEKLY CRAVINGS (docs/PLAN-TAVERN-DEEP.md slice 6; owner 30 Nov Q11 = the recommendation: 3 weeks shown, +15%). cravings.ts. All numbers tunable.
/** The renown rank that opens the cravings chalkboard (and the craving pay). */
export const CRAVING_FROM_RANK = 2;
/** A craved sale pays this share of the price on top (rounded, at least 1), OUTSIDE the house-bonus cap. */
export const CRAVING_BONUS = 0.15;
/** When a craved thing is on the menu, this share of guests wants it first (the rng is only used then). */
export const CRAVING_WANT_CHANCE = 0.3;
/** The chalkboard shows this week and the next ones: this many weeks in all. */
export const CRAVING_WEEKS_SHOWN = 3;
/** balance.ts: the share of sales assumed craved (a third) when the craved things are kept stocked. */
export const CRAVING_SALE_SHARE_ASSUMED = 1 / 3;

/** DH1 room themes: the most appeal a finished theme adds to the tavern (capped; the balance gates stay green). */
export const THEME_APPEAL_MAX = 2;
/** DH1: a theme must be at least this share complete before it adds any appeal. */
export const THEME_BONUS_MIN_SHARE = 0.5;

// G4 REGULARS (+RG-1, GT-1 tastes; docs/ROADMAP.md NEXT 10 item 3). regulars.ts + data/regulars.json. PROPOSAL numbers, OWNER OPEN.
/** A guest who comes in ALONE is a regular when |guest id| is a multiple of this (pure, no rng) and a regular's favourite or taste is on the menu. */
export const REGULAR_EVERY = 4;
/** Kill switch: regulars come (TavernWorld.regulars overrides it per step; the older seeded rules tests run without them, like bar guests). */
export const REGULARS_ENABLED = true;
/** PLAN-TAVERN-FEEL Slice B (regularEvenings.ts): on a day that is some regulars' evening they stand first in the regulars' rotation and
 *  count this many times in it (1 = no change). The count of regulars per hour does not change: still every REGULAR_EVERY-th lone guest. */
export const REGULAR_EVENING_WEIGHT = 2;
/** Slice B: the week's big evening (0 Sun .. 6 Sat, UTC), when every regular the player has MET counts as on their evening. null = none.
 *  OWNER OPEN (PLAN-TAVERN-FEEL section 3, advice Friday = 5); off until the owner picks a day. */
export const REGULAR_BIG_EVENING: number | null = null;
/** Slice B: a regular names their next evening on leaving every n-th visit (after their fav / plain word, never on a story step). */
export const REGULAR_SEE_YOU_EVERY = 2;
/** IDEAS B11 ASKED AFTER YOU (regularEvenings.ts askedAfterYou): the hour (UTC) a regular's evening counts as 'been'. A gap that passes it
 *  gives ONE warm line on the welcome back card ('Hob Wicket came by on Thursday evening and asked after you.'); no loss, no counter. */
export const REGULAR_EVENING_HOUR_UTC = 18;
/** IDEAS B5 THEY NOTICE (regularRemark.ts): a regular from this many visits on remarks once on a worn piece of this rank or better. */
export const REGULAR_REMARK_MIN_VISITS = 2;
/** BIG-TAV-2 slice 1 (regularWorldAsk.ts): a place regular from this many visits on names one thing from today's world, once a UTC day. */
export const REGULAR_WORLD_ASK_MIN_VISITS = 2;
/** BIG-TAV-2 SHOW ME (regularShowMe.ts): a place regular from this many visits on asks to see a find of their world (words only). */
export const REGULAR_SHOW_ME_MIN_VISITS = 3;
/** IDEAS B8 A REGULAR POINTS (regularHint.ts): on a busy night a regular who knows you (this many visits) and was already served names the
 *  most urgent order (one that already called out), once per regular per visit and once per waiting guest. A hint only: no money, no rng. */
export const REGULAR_HINT_MIN_VISITS = 2;
/** IDEAS B8: 'busy' = at least this many table guests waiting on an order at once. */
export const REGULAR_HINT_MIN_WAITING = 2;
/** A regular who orders their favourite adds this many gems to the house bonus (INSIDE the house-bonus cap, never on top of it) ... */
export const REGULAR_FAV_GEMS = 2;
/** ... and this many for a dish or drink of their taste. */
export const REGULAR_TASTE_GEMS = 1;
export const PAIRING_GEMS = 1;
export const GUEST_TASTE_EVERY = 5;
export const CELLAR_PARTY_DAY = 6; // Saturday, UTC
// RG2 REGULARS REFRESH + F5-1 THE USUAL (regularsStory.ts). Friendship pays NO money: hearts, story steps and one bound keepsake only.
/** Friendship points for one heart each (points = visits + REGULAR_REQUEST_POINTS x requests served + usuals poured right). 5 hearts = the whole story. */
export const REGULAR_HEART_STEPS = [1, 4, 8, 13, 20] as const;
/** A request served is worth this many friendship points. */
export const REGULAR_REQUEST_POINTS = 3;
/** From this many hearts a regular orders "the usual" (no ticket; the player pours from memory). */
export const REGULAR_USUAL_HEARTS = 3;
/** ... and only when guests can order at least this many things now (with one thing on the menu there is nothing to remember). */
export const REGULAR_USUAL_MIN_OFFERS = 2;
// GUEST OF THE EVENING (eveningGuest.ts, owner 22 Dec): each UTC day ONE met regular has a wish from the lake, the mine or your land.
/** Kill switch. */
export const EVENING_GUEST_ENABLED = true;
/** A regular counts as known (may be the guest of the evening) from this many visits. */
export const EVENING_GUEST_MIN_VISITS = 2;
/** A wish handed over is worth this many friendship points (the same as a request served): hearts, story, keepsake. Never money. */
export const EVENING_WISH_POINTS = 3;
/** How many of the thing the wish asks for, by kind. */
export const EVENING_WISH_QTY = { fish_dish: 1, mine: 2, crop: 2 } as const;
/** A regular with hearts asks for their next request on every n-th visit ("now and then"). */
export const REGULAR_REQUEST_EVERY = 2;
// B13 KEEPSAKE SEAT (IDEAS-14DEC B13, keepsakeSeat.ts): a regular whose keepsake stands in your tavern sits by it. Looks and words only, no money.
/** A free seat counts as "by the keepsake" when its sit point is at most this far (px; 3 build cells) from the keepsake's anchor. */
export const KEEPSAKE_SEAT_RANGE_PX = 96;
/** After the first time (always said), they say their keepsake line on every n-th visit they sit by it. */
export const KEEPSAKE_LINE_EVERY = 3;

// D-TR1 WAITING BENCH + DOOR LINE (docs/RESEARCH-DEEP-TRAVELLERS-REST.md D-TR1). queue.ts. PROPOSAL numbers, OWNER OPEN. No money of its own.
/** Kill switch: guests who find no free seat wait in a line by the door (TavernWorld.doorLine overrides it per step; older rules tests run without it). */
export const DOOR_LINE_ENABLED = true;
/** Line places by the door without a bench. */
export const DOOR_LINE_BASE = 2;
/** Each waiting bench adds this many line places (its 3 seats). */
export const DOOR_LINE_PER_BENCH = 3;
/** The line never holds more than this (GUEST_MAX still caps all guests). */
export const DOOR_LINE_MAX = 8;
/** A guest gives up after this much LINE time; line time runs at DOOR_LINE_WAIT_RATE of real time (and only while the player is in the tavern). */
export const DOOR_LINE_LIMIT_MS = 45_000;
/** Line patience ticks slower than order patience: 0.5 = a line guest waits 90 s of real time. */
export const DOOR_LINE_WAIT_RATE = 0.5;
/** The furniture type of the waiting bench: its seats are line places, never table seats. */
export const WAITING_BENCH_ID = 'waiting_bench';

/** Owner 2 Dec: the Lantern Eye pill (V key) is off in the 3D HUD; the code stays, flip this to bring it back. */
export const LANTERN_EYE_BUTTON_ENABLED = false;
/** Owner 2 Dec: the Lantern Glass pill (I key, Alt hover) is off in the 3D HUD; the code stays, flip this to bring it back. */
export const LANTERN_GLASS_ENABLED = false;

// F4 CELLAR RATS = FPW7 NIGHT INTRUDER (docs/PLAN-FUN-MINIGAMES.md, cellarRats.ts). One skill round per night in the cellar; worst loss ONE mug; a win gives nothing.
/** Kill switch: false = no rats ever. */
export const CELLAR_RATS_ENABLED = true;
/** Rats come only after this much of the night has run (ms) and never in the last round. */
export const RATS_AFTER_NIGHT_MS = 90_000;
/** No rats before this player level (the cellar itself is there from the start). */
export const RATS_MIN_LEVEL = 2;
/** Rats in one round (min, max). */
export const RATS_COUNT: readonly [number, number] = [3, 5];
/** Each rat runs from its start to the kegs in this many ms (min, max), and starts within RATS_SPAWN_SPREAD_MS of the round start. */
export const RATS_RUN_MS: readonly [number, number] = [2600, 4200];
export const RATS_SPAWN_SPREAD_MS = 3200;
/** Lanes the rats run along (the client lays them across the cellar). */
export const RATS_LANES = 4;
