// The gentle 'Save your game' prompt for GUESTS (L8, docs/PLAN-GUEST-ACCOUNTS.md 7). Pure: the client passes what it read from the
// save and from its device record. The prompt never blocks anything: it is one small card with 'Later'.
// Rule: only a guest; only after the first finished tavern night OR the first opened pack OR level 3; never during a dungeon run or
// a running tavern night; at most once per SAVE_PROMPT_GAP_MS; after SAVE_PROMPT_PATIENT_AFTER times 'Later' it waits a week.

/** At most one prompt per day. */
export const SAVE_PROMPT_GAP_MS = 24 * 3_600_000;
/** After this many prompts answered 'Later' the gap becomes SAVE_PROMPT_LONG_GAP_MS. */
export const SAVE_PROMPT_PATIENT_AFTER = 3;
export const SAVE_PROMPT_LONG_GAP_MS = 7 * 24 * 3_600_000;
/** The level that is a reason by itself. */
export const SAVE_PROMPT_LEVEL = 3;

export type SavePromptReason = 'night' | 'pack' | 'level';

/** What the rule needs from the game (savePromptFacts reads it from a GameState-shaped object). */
export interface SavePromptFacts {
  /** A tavern night was rung and is over. */
  nightDone: boolean;
  /** Packs opened so far, all kinds. */
  packsOpened: number;
  level: number;
  /** A dungeon run or a tavern night is going on: never ask now. */
  busy: boolean;
}

/** The device record (a device setting, not part of the game save). */
export interface SavePromptRecord {
  /** When the prompt was last shown (ms), or 0. */
  lastAt: number;
  /** How often it was shown. */
  shown: number;
}

export const SAVE_PROMPT_RECORD_KEY = 'pixel-hotel-save-prompt';

/** The first reason that holds, in the order night, pack, level; null = none yet. */
export function savePromptReason(f: SavePromptFacts): SavePromptReason | null {
  if (f.nightDone) return 'night';
  if (f.packsOpened > 0) return 'pack';
  if (f.level >= SAVE_PROMPT_LEVEL) return 'level';
  return null;
}

/** The reason to show the prompt NOW, or null. A device clock set back (lastAt in the future) counts as just shown. */
export function savePromptDue(isGuest: boolean, f: SavePromptFacts, rec: SavePromptRecord, now: number): SavePromptReason | null {
  if (!isGuest || f.busy) return null;
  const reason = savePromptReason(f);
  if (!reason) return null;
  if (rec.shown > 0) {
    const gap = rec.shown >= SAVE_PROMPT_PATIENT_AFTER ? SAVE_PROMPT_LONG_GAP_MS : SAVE_PROMPT_GAP_MS;
    if (now - rec.lastAt < gap) return null;
  }
  return reason;
}

export const savePromptShown = (rec: SavePromptRecord, now: number): SavePromptRecord => ({ lastAt: now, shown: rec.shown + 1 });

/** Reads a stored record; anything odd = never shown. */
export function parseSavePromptRecord(raw: string | null): SavePromptRecord {
  try {
    const o = raw === null ? null : (JSON.parse(raw) as Partial<SavePromptRecord> | null);
    if (o && typeof o.lastAt === 'number' && Number.isFinite(o.lastAt) && typeof o.shown === 'number' && Number.isInteger(o.shown) && o.shown >= 0) return { lastAt: o.lastAt, shown: o.shown };
  } catch {
    // not JSON
  }
  return { lastAt: 0, shown: 0 };
}

/** The facts from a parsed save state (unknown shape: a wrong or old save just gives 'no reason'). */
export function savePromptFacts(state: unknown): SavePromptFacts {
  const none: SavePromptFacts = { nightDone: false, packsOpened: 0, level: 1, busy: false };
  if (typeof state !== 'object' || state === null) return none;
  const s = state as { player?: { level?: unknown; packsOpened?: unknown }; run?: unknown; tavern?: { night?: { ended?: unknown } | null; nightRestUntil?: unknown } };
  const night = s.tavern?.night;
  const nightRunning = typeof night === 'object' && night !== null && night.ended === undefined; // tavernNight.ts nightActive
  const rung = typeof s.tavern?.nightRestUntil === 'number' && s.tavern.nightRestUntil > 0;
  let packs = 0;
  const po = s.player?.packsOpened;
  if (typeof po === 'object' && po !== null) for (const v of Object.values(po as Record<string, unknown>)) if (typeof v === 'number' && v > 0) packs += v;
  return {
    nightDone: rung && !nightRunning,
    packsOpened: packs,
    level: typeof s.player?.level === 'number' ? s.player.level : 1,
    busy: (s.run !== null && s.run !== undefined) || nightRunning,
  };
}

/** One calm line per reason for the card. */
export const SAVE_PROMPT_LINES: Record<SavePromptReason, string> = {
  night: 'A fine first night! Your tavern is saved on this device only.',
  pack: 'Nice finds! Your game is saved on this device only.',
  level: 'Level 3! Your game is saved on this device only.',
};
