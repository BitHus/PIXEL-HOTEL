// EVENTS (EV3-1 MIDWINTER LIGHTS, owner L4 + L5 3 Dec; docs/RESEARCH-EVENTS-3DEC.md, docs/OWNER-DECISIONS.md L5). All numbers PROPOSALS.
// Time is always passed in (UTC ms); nothing here reads a clock.

/** Kill switch: false = no Midwinter Lights at all (no season look, no card, no tasks, no festive recipe), whatever the date or a debug override. */
export const MIDWINTER_ENABLED = true;
/** The 2026 window: 15 Dec 2026 00:00 UTC (inclusive) to 5 Jan 2027 23:59 UTC (MIDWINTER_END_MS is the first ms AFTER it). */
export const MIDWINTER_START_MS = Date.UTC(2026, 11, 15, 0, 0, 0);
export const MIDWINTER_END_MS = Date.UTC(2027, 0, 6, 0, 0, 0);
/** The event comes back every year on the same days: the window that starts in `year`. */
export const midwinterWindow = (year: number): { startMs: number; endMs: number } => ({ startMs: Date.UTC(year, 11, 15), endMs: Date.UTC(year + 1, 0, 6) });
/** The first year of the event: progress saved without a year is this one's. Also the year in the Book ("Midwinter Lights 2026"). */
export const MIDWINTER_YEAR = 2026;
/** Task 1: guests served something warm (riddle tag 'warm': warm drinks and hot dishes). */
export const MIDWINTER_SERVE_GOAL = 5;
/** Task 2: lanterns lit in the realm near the doorstep. */
export const MIDWINTER_LANTERNS = 3;
/** How near (blocks, side reach on x and z) the feet must be to light a lantern. */
export const MIDWINTER_LANTERN_REACH = 2;
/** Task 3: pine boughs fetched (one per realm tree felled while the event runs; they also brew the festive drink). */
export const MIDWINTER_BOUGH_GOAL = 1;
/** Boughs a felled realm tree gives while the event runs. */
export const MIDWINTER_BOUGHS_PER_TREE = 1;
/** MW8: the card and one toast warn this long before the window ends (UI only, no economy number). */
export const MIDWINTER_WARN_MS = 24 * 60 * 60 * 1000;

// EV3 EVENT TICKETS (owner 3 Dec: a plain bag item, no wallet field, NO visible earn cap; the limit is the event stall's small stock + prices,
// shared/data/midwinter.json shop). Earned by serving while Midwinter Lights runs (events/midwinterTickets.ts). PROPOSALS.
/** Hidden kill switch: false = no tickets are earned and the event stall is shut (tickets already in a bag stay there). */
export const MIDWINTER_TICKETS_ENABLED = true;
/** LEFT-OVER WEEK (manager 23 Dec): the event stall stays open this long after the event, to spend left-over tickets. None are earned then. */
export const MIDWINTER_STALL_EXTRA_MS = 7 * 24 * 60 * 60 * 1000;
/** The first ms the stall is shut: 13 Jan 2027 00:00 UTC (12 Jan is its last day). */
export const MIDWINTER_STALL_END_MS = MIDWINTER_END_MS + MIDWINTER_STALL_EXTRA_MS;
/** Tickets for every order handed to a guest while the event runs. */
export const MIDWINTER_TICKETS_PER_SERVE = 1;
/** Extra tickets when that order is something WARM (riddle tag 'warm', the event's theme). */
export const MIDWINTER_TICKETS_WARM_BONUS = 1;
/** A serving STREAK: serves at most this far apart (ms) keep it going. */
export const MIDWINTER_STREAK_GAP_MS = 90_000;
/** Every this many serves in one streak pays the streak bonus. */
export const MIDWINTER_STREAK_EVERY = 5;
/** Tickets of the streak bonus. */
export const MIDWINTER_STREAK_BONUS = 2;

// EF10 EVENT FRAME (docs/RESEARCH-EVENTS-FIVE-GAMES.md 4.2; shared/data/events.json + events/eventFrame.ts). Built BESIDE the live Midwinter code:
// false = the frame answers "no event" for every date and nothing reads it; Midwinter keeps running on events/midwinter.ts. Switch in January.
export const EVENT_FRAME_ENABLED = false;
