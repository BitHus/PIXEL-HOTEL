// TRADE WINDOW (owner 1 Dec night, docs/PLAN-TRADE.md): the numbers of the two-player trade window (shared/src/trade.ts).
// PROPOSALS to try; the real trade waits for the server (PLAN-ONLINE P4/P5).

/** Kill switch for REAL trades: false until the server owns items (P5). The rules and the debug test partner work either way. */
export const TRADE_ENABLED = false;
/** Lines per side (one line = one stack of a material, one spare clothing kind, or one furniture piece). */
export const TRADE_SLOTS = 12;
/** Both sides locked: this long before Accept opens (ms). Any change in it unlocks both. */
export const TRADE_COUNTDOWN_MS = 3000;
/** After an offer edit nobody can lock for this long (ms): a last-second swap can never be locked in blind. */
export const TRADE_RELOCK_MS = 2000;
/** A trade request nobody answers is dropped after this (ms). */
export const TRADE_REQUEST_TTL_MS = 30_000;
/** An open window with no action at all closes after this (ms). */
export const TRADE_IDLE_MS = 300_000;
/** New accounts cannot trade until they are this old (ms; 3 days, PLAN-ONLINE P4). */
export const TRADE_NEW_ACCOUNT_MS = 3 * 24 * 60 * 60 * 1000;
/** Finished trades per player per day (UTC day). */
export const TRADE_DAILY_MAX = 20;
/** Legendary items stay out of trades at first (PLAN-ONLINE P4 rank limits). */
export const TRADE_LEGENDARY_ENABLED = false;
/** Value-gap warning: one side worth at least this many times the other ... */
export const TRADE_GAP_WARN_RATIO = 3;
/** ... and at least this many gems of baseValue apart (small trades never warn). */
export const TRADE_GAP_WARN_MIN = 50;
