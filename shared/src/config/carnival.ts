// CARNIVAL (owner 3 Dec late, docs/OWNER-DECISIONS.md L14 / L14b / L14c / L14d; ROADMAP L2c). Pure rules only, all behind ONE flag. All numbers PROPOSALS.
// Time is always passed in (UTC ms); nothing here reads a clock.

/** Kill switch: false = the carnival is never open, tickets are not earned from quests, no prize rolls. ON since 18 Dec (KEUZE-14DEC 5: the SMALL
 *  version, five booths + the prize tent, always open); ?carnival=0 turns it off for a page on the dev server. */
export const CARNIVAL_ENABLED = true;
/** KEUZE-14DEC 5 (owner 14 Dec, small version): the grounds are open at every hour; false = the L14d evening + weekend hours below. */
export const CARNIVAL_ALWAYS_OPEN = true;
/** Open every evening from this UTC hour (inclusive) ... */
export const CARNIVAL_EVENING_START_HOUR = 18;
/** ... to this UTC hour (exclusive): 18:00 to 23:00. */
export const CARNIVAL_EVENING_END_HOUR = 23;
/** Weekend (Saturday and Sunday, UTC) the grounds are open all day. UTC getUTCDay numbers. */
export const CARNIVAL_WEEKEND_DAYS: readonly number[] = [6, 0];

/** L14b: carnival tickets a finished quest / board request / errand adds (a plain bag item 'carnival_ticket'; never gems or gold).
 *  Wired: quests (questBoard claimQuest), commission hand-ins (commissions handIn), errands (errands handInErrand), each in the reward's own ledger entry. */
export const CARNIVAL_TICKET_PER_QUEST = 1;
/** TK2: only the FIRST this-many errands a save finishes add carnival tickets (errands went 3 -> 20; the ticket supply from errands stays
 *  what it was with 3: no new gem income through carnival prizes). */
export const ERRAND_TICKET_HANDINS_MAX = 3;
/** L14b: tickets one game costs. */
export const CARNIVAL_TICKETS_PER_GAME = 1;

// L14c PRIZES (shared/src/carnivalPrizes.ts): rank first (RANK_WEIGHTS, as packs), then a kind by these weights, then an item.
/** Gems a gem prize pays by rank (tiny). */
export const CARNIVAL_GEMS_BY_RANK = { common: 2, rare: 4, ultra_rare: 8, legendary: 0 } as const;
/** Hard cap on the gems of any one prize, whatever the table says. */
export const CARNIVAL_GEM_CAP = 10;
/** Kind weights per rank (a kind with no item of that rank is skipped). The legendary rank is the tiny follower pet only. */
export const CARNIVAL_KIND_WEIGHTS = {
  common: { gems: 50, furniture: 30, clothing: 20 },
  rare: { gems: 30, furniture: 40, clothing: 30 },
  ultra_rare: { gems: 20, furniture: 40, clothing: 40 },
  legendary: { pet: 100 },
} as const;
/** The legendary tiny follower pets (original, cosmetic: follows you, no stats; tradeable like every item, L14d). Ids only; art comes later. */
export const CARNIVAL_PET_IDS: readonly string[] = ['pet_ember_mouse', 'pet_lantern_moth', 'pet_pocket_dragon'];
/** These are earned (trophies.json showpieces), bound, never a carnival prize and never for sale. */
export const EARNED_PET_IDS: readonly string[] = ['pet_kiwi', 'pet_fox', 'pet_star_ray', 'pet_sky_serpent'];
/** Every pet that can walk with you out of the bag (companion.ts). */
export const COMPANION_PET_IDS: readonly string[] = [...CARNIVAL_PET_IDS, ...EARNED_PET_IDS];

// L2c CLIENT + WIRING (4 Dec): the grounds, the game booths and the prize booth. All PROPOSALS (owner numbers).
/** The grounds' room id (a data room like the castle square: negative, never saved). */
export const CARNIVAL_ROOM_ID = -101;
/** The score a paid round needs for ONE prize token, per booth game (darts = total of CARNIVAL_DARTS_PER_ROUND darts, mug tower = mugs,
 *  bowling = points (25 Dec: 20 -> 26, together with the leaning lanes of barrelBowling.ts: a steady hand wins, one swipe repeated does not), bard's beat = best streak, claw = prizes lifted out). A win pays a token, never gems or gold. */
export const CARNIVAL_WIN_SCORE = { darts: 60, claw: 1, bard_beat: 8, mug_tower: 8, bowling: 26 } as const;
/** Darts thrown in one paid round at the darts booth. */
export const CARNIVAL_DARTS_PER_ROUND = 3;
/** GATE (balanceFaucets carnivalTicketGate): the average gems one ticket can turn into (odds x gem prizes) must stay at or under this. */
export const CARNIVAL_GEMS_PER_TICKET_MAX = 2;
/** GATE: the average gems a whole day of tickets can turn into (daily quests + a running event's quests + the commission board's
 *  COMMISSION_HANDINS_PER_DAY hand-ins) must stay at or under this. Errands are one-time (each once per save) and are gated apart. */
export const CARNIVAL_GEMS_PER_DAY_MAX = 10;
