// F4 BARD'S BEAT (ROADMAP 2.16d, docs/PLAN-FUN-MINIGAMES.md 4): a calm rhythm game in the tavern. Rule: shared/src/bardBeat.ts, tunes: shared/data/bardTunes.json.
// SKILL ONLY: it never pays gems, gold, tokens or items; the best streak is a device pref. Every number here is a PROPOSAL (untuned, nobody has played it).

/** Kill switch: the 'Play Bard's Beat' row in the bar Menu's Tavern fun fold. */
export const BARD_BEAT_ENABLED = true;
/** A tap this close to the beat (either side, ms) is PERFECT. */
export const BARD_PERFECT_MS = 70;
/** A tap this close to the beat (either side, ms) is still GOOD; farther is no hit. */
export const BARD_GOOD_MS = 140;
/**
 * LATENCY TOLERANCE: phones show and sound a beat a little late and a finger lands late, so the LATE side of both windows is this much wider (ms).
 * Two notes of a tune are never closer than 2 x BARD_GOOD_MS + this (bardBeat.test), so windows never overlap.
 */
export const BARD_LATE_SLACK_MS = 60;
/** Count-in beats before the first note (soft ticks). */
export const BARD_LEAD_IN_BEATS = 4;
/** A cue is on its way to the ring for this long before its beat (ms): the reading time of the lane. */
export const BARD_APPROACH_MS = 1600;
/** Score of a perfect / good tap, before the streak bonus. */
export const BARD_SCORE_PERFECT = 100;
export const BARD_SCORE_GOOD = 50;
/** Each hit in a row adds this much to the next hit, up to the cap. */
export const BARD_STREAK_BONUS = 10;
export const BARD_STREAK_BONUS_MAX = 50;
/** From this streak seated guests hum along; from the second one they clap (look only). */
export const BARD_HUM_STREAK = 4;
export const BARD_CLAP_STREAK = 8;
/** A tune's tempo must stay calm (beats a minute). */
export const BARD_BPM_MIN = 60;
export const BARD_BPM_MAX = 88;
