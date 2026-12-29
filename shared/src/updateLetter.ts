// UPDATE LETTER (owner 3 Dec): when shared/data/updateLetters.json has a letter newer than the one this device last read, the 3D game
// shows it once. Pure helpers only; the storage of the last-read id and the card live on the client (three/game/updateLetter3d.ts).
import data from '../data/updateLetters.json';
import { midwinterWindow, NEW_SAVE_LETTER_QUIET_MS } from './config.ts';
import { midwinterOpen, midwinterYear } from './events/midwinter.ts';
import { canSpendMidwinterTickets, midwinterStallView } from './events/midwinterTickets.ts';
import type { GameState } from './gameState.ts';

export type LetterSeal = 'ale' | 'leaf' | 'star' | 'anvil';
export type LetterDoodle = 'mug' | 'leaf' | 'star' | 'anvil';

export interface UpdateLetter {
  /** YYYY-MM-DD, then YYYY-MM-DD-02 through -99 for later editions that day. Newest first. */
  id: string;
  title: string;
  seal: LetterSeal;
  doodle: LetterDoodle;
  /** 3 to 6 short player-facing lines. */
  lines: readonly string[];
  /** Current guidance shown separately from the original letter. */
  notice?: 'bell' | 'midwinter';
  note?: string;
  /** The writer's funny postscript (optional). */
  ps?: string;
}

interface LetterContext {
  state: GameState;
  at: number;
}

function through(endMs: number): string {
  return new Date(endMs - 1).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) + ' (UTC)';
}

const notices = {
  bell: () => 'From Renown rank 1, tap the register → Menu → More → Ring the bell. Closing or leaving ends the night. Ring again 20 minutes after the start.',
  midwinter: (current?: LetterContext) => {
    if (!current) return '';
    const { state, at } = current;
    if (midwinterOpen(at)) return `Midwinter runs through ${through(midwinterWindow(midwinterYear(at)).endMs)}.`;
    const stall = midwinterStallView(state, at);
    return stall.leftover && canSpendMidwinterTickets(stall) ? `Spend your Midwinter tickets at Wren’s stall through ${through(stall.endMs)}.` : '';
  },
};

export function letterNote(l: UpdateLetter, current?: LetterContext): string {
  return [l.notice && notices[l.notice]?.(current), l.note].filter(Boolean).join(' ');
}

export const UPDATE_LETTERS: readonly UpdateLetter[] = (data as { letters: UpdateLetter[] }).letters;
/** LF1: the one letter a brand-new save gets instead of the update letters (id 'welcome'). */
export const WELCOME_LETTER: UpdateLetter = (data as { welcome: UpdateLetter }).welcome;

export type LetterPick = { kind: 'welcome' | 'update'; letter: UpdateLetter } | null;

/**
 * LF1: which letter (if any) to deliver now. A save younger than NEW_SAVE_LETTER_QUIET_MS (`saveAgeMs`, null = unknown = an old save)
 * gets the welcome letter once (`welcomeRead`) and never an update letter; an older save gets the newest unread update letter (letterToShow).
 * When the welcome letter is read the caller also marks the newest due update letter read, so a new player never gets a changelog of
 * things the game already had when they started.
 */
export function letterPick(letters: readonly UpdateLetter[], lastReadId: string | null | undefined, welcomeRead: boolean, saveAgeMs: number | null, today?: string): LetterPick {
  if (saveAgeMs !== null && saveAgeMs < NEW_SAVE_LETTER_QUIET_MS) return welcomeRead ? null : { kind: 'welcome', letter: WELCOME_LETTER };
  const l = letterToShow(letters, lastReadId, today);
  return l ? { kind: 'update', letter: l } : null;
}
/** The recurring writer who signs every letter, and the courier bird. */
export const LETTER_WRITER = 'Mabel, keeper of the Barrel Post';
export const LETTER_BIRD = 'Quill';

/** The letters that are due on `today` ('YYYY-MM-DD', the reader's calendar day, passed in): a letter never arrives before its date
 *  (TESTER 3 DEC 6: a letter written ahead for 4 Dec showed on 3 Dec). No `today` = all letters. Order kept (newest first). */
export function lettersDue(letters: readonly UpdateLetter[], today?: string): readonly UpdateLetter[] {
  return today ? letters.filter((l) => l.id.slice(0, 10) <= today) : letters;
}

/** A 'YYYY-MM-DD' day from a year, month (1-12) and day. */
export function letterDay(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function datedId(id: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}(?:-(?:0[2-9]|[1-9]\d))?$/.test(id)) return false;
  const day = id.slice(0, 10);
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

/** Compare the whole edition ID so a rollback or a local date change cannot redeliver older news. */
export function letterToShow(letters: readonly UpdateLetter[], lastReadId: string | null | undefined, today?: string): UpdateLetter | null {
  const newest = lettersDue(letters, today)[0];
  if (!newest) return null;
  if (newest.id === lastReadId || (lastReadId && datedId(lastReadId) && newest.id < lastReadId)) return null;
  return newest;
}

/** Every letter except the newest, newest first (the 'Past letters' bundle). */
export function pastLetters(letters: readonly UpdateLetter[]): readonly UpdateLetter[] {
  return letters.slice(1);
}

/** Data problems (empty list = fine): unique ids, newest first, 3 to 6 lines, no internal wording. */
export function checkLetters(letters: readonly UpdateLetter[]): string[] {
  const bad: string[] = [];
  const seen = new Set<string>();
  letters.forEach((l, i) => {
    if (l.id !== 'welcome' && !datedId(l.id)) bad.push(`${l.id}: invalid date or edition`);
    if (seen.has(l.id)) bad.push(`${l.id}: duplicate id`);
    seen.add(l.id);
    const prev = letters[i - 1];
    if (prev && prev.id <= l.id) bad.push(`${l.id}: not newest first`);
    if (l.lines.length < 3 || l.lines.length > 6) bad.push(`${l.id}: needs 3 to 6 lines`);
    if (l.title.trim() === '') bad.push(`${l.id}: empty title`);
    if (l.notice && !(l.notice in notices)) bad.push(`${l.id}: unknown notice`);
    for (const t of [...l.lines, l.ps ?? '', letterNote(l)]) {
      if (/\bSAVE\b|\bflag\b|\bGameAPI\b/i.test(t)) bad.push(`${l.id}: internal wording in "${t}"`);
      // LF1: retired features (owner 3 Dec L8: no multi-block tools) must not be promised in a letter.
      if (/whole row|several blocks at once/i.test(t)) bad.push(`${l.id}: retired feature in "${t}"`);
    }
  });
  return bad;
}
