// C6 LOUD SINGER + NOTABLE GUESTS (+ GT9 botanist, FH3 house critic, NC-1 odd guests; docs/PLAN-WAVE-C.md C6, docs/ROADMAP.md NEXT 10 item 6).
// song.ts, notables.ts, visitors.ts, guestKinds.ts. Owner Q80 (2 Dec): joining a song = 1 gem tip on the singer's order + 3 renown per guest at that
// table. Every other number is a PROPOSAL (OWNER OPEN). Only SONG_TIP pays gems: its gate is in balanceFaucets.ts (songGemsPerHourMax).

// ---------- The singer (song.ts) ----------
/** Kill switch: guests sometimes start a song (the client steps song.ts stepSong). */
export const SONG_ENABLED = true;
/** How often a song may start (checked while the player is in the tavern). */
export const SONG_CHECK_MS = 60_000;
/** At least this many seated guests before a song can start. */
export const SONG_MIN_SEATED = 3;
/** The chance a check starts a song (outside a tavern night) ... */
export const SONG_CHANCE = 0.2;
/** ... and during a tavern night. */
export const SONG_NIGHT_CHANCE = 0.5;
/** A song lasts this long (ignored = it simply ends). */
export const SONG_MS = 20_000;
/** Join: renown per guest at the singer's table (owner Q80). */
export const SONG_RENOWN = 3;
/** Join: at most this many guests at the table count (the singer included). */
export const SONG_TABLE_MAX = 4;
/** Join: the tip (gems) added to the singer's own order (owner Q80). The ONLY gem of this file: gated in balanceFaucets.ts. */
export const SONG_TIP = 1;
/** Join: the tip is paid at most once per this much time (renown always). Set by the EC3 gate (balanceFaucets.ts): song gems stay under 1% of the guests' gems per hour at every stage. */
export const SONG_TIP_GAP_MS = 12 * 60_000;
/** Hush: every guest waiting for an order gets this much more patience. */
export const SONG_HUSH_CALM_MS = 6_000;

// ---------- The notable guest (notables.ts, data/notables.json) ----------
/** Kill switch: from renown rank NOTABLE_FROM_RANK a named visitor comes once a week (TavernWorld.visitors overrides it per step). */
export const VISITORS_ENABLED = true;
/** The renown rank (4 Talked about) from which the weekly notable visitor comes. */
export const NOTABLE_FROM_RANK = 4;
/** Renown when a notable's wish was served (never gems or gold). */
export const NOTABLE_RENOWN = 60;
/** A notable who left without their wish comes round again after this long (they never expire). */
export const NOTABLE_RETRY_MS = 15 * 60_000;
/** The furniture the FIRST notable ever met gives (inCatalog false, ledger 'renown'). */
export const VISITORS_BOOK_ID = 'visitors_book';

// ---------- GT9 the botanist (visitors.ts) ----------
/** From this renown rank (2 Warm stop) the botanist may come. */
export const BOTANIST_FROM_RANK = 2;
/** At most one botanist visit per this much real time. */
export const BOTANIST_COOLDOWN_MS = 3 * 86_400_000;

// ---------- FH3 the house critic (visitors.ts) ----------
/** From this renown rank (3 Busy house) the house critic may come. */
export const CRITIC_FROM_RANK = 3;
/** At most one critic visit (one review) per this much real time. */
export const CRITIC_COOLDOWN_MS = 7 * 86_400_000;

// ---------- NC-1 odd guests (guestKinds.ts, data/guestKinds.json) ----------
/** Kill switch: some ordinary guests are odd characters with their own lines (cosmetic; TavernWorld.oddGuests overrides it per step). */
export const ODD_GUESTS_ENABLED = true;
/** A guest is odd when |guest id| % ODD_GUEST_EVERY === ODD_GUEST_AT (deterministic, no rng). */
export const ODD_GUEST_EVERY = 4;
export const ODD_GUEST_AT = 2;

// ---------- D6 waiting posture (waitPosture.ts) and the new-piece line (guestNotice.ts) ----------
/** A waiting guest sits calm while more than this share of the patience is left, then drums the fingers; from the warn mark on they look up and wave. */
export const WAIT_CALM_FRAC = 0.66;
/** A guest notices a newly placed tavern piece within this distance (world px, 4 cells). */
export const NOTICE_RANGE_PX = 128;
/** At least this long between two new-piece lines (ms). */
export const NOTICE_GAP_MS = 10_000;
/** The wet fisher warms the hands this long after sitting down (ms, look only). */
export const ODD_WARM_MS = 12_000;
