// UPDATE LETTER (owner 3 Dec): when the newest letter in shared/data/updateLetters.json is not the one this device last read, the 3D game
// shows it once. Pure helpers only; the storage of the last-read id and the card live on the client (three/game/updateLetter3d.ts).
import data from '../data/updateLetters.json';

export type LetterSeal = 'ale' | 'leaf' | 'star' | 'anvil';
export type LetterDoodle = 'mug' | 'leaf' | 'star' | 'anvil';

export interface UpdateLetter {
  /** A date like '2026-12-03'; newest first in the data. */
  id: string;
  title: string;
  seal: LetterSeal;
  doodle: LetterDoodle;
  /** 3 to 6 short player-facing lines. */
  lines: readonly string[];
  /** The writer's funny postscript (optional). */
  ps?: string;
}

export const UPDATE_LETTERS: readonly UpdateLetter[] = (data as { letters: UpdateLetter[] }).letters;
/** The recurring writer who signs every letter, and the courier bird. */
export const LETTER_WRITER = 'Mabel, keeper of the Barrel Post';
export const LETTER_BIRD = 'Quill';

/** The letters that are due on `today` ('YYYY-MM-DD', the reader's calendar day, passed in): a letter never arrives before its date
 *  (TESTER 3 DEC 6: a letter written ahead for 4 Dec showed on 3 Dec). No `today` = all letters. Order kept (newest first). */
export function lettersDue(letters: readonly UpdateLetter[], today?: string): readonly UpdateLetter[] {
  return today ? letters.filter((l) => l.id <= today) : letters;
}

/** A 'YYYY-MM-DD' day from a year, month (1-12) and day. */
export function letterDay(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** The letter to show: the newest one (due on `today` when given) when its id differs from the last-read id, else null. */
export function letterToShow(letters: readonly UpdateLetter[], lastReadId: string | null | undefined, today?: string): UpdateLetter | null {
  const newest = lettersDue(letters, today)[0];
  if (!newest) return null;
  return newest.id === lastReadId ? null : newest;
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
    if (seen.has(l.id)) bad.push(`${l.id}: duplicate id`);
    seen.add(l.id);
    const prev = letters[i - 1];
    if (prev && prev.id <= l.id) bad.push(`${l.id}: not newest first`);
    if (l.lines.length < 3 || l.lines.length > 6) bad.push(`${l.id}: needs 3 to 6 lines`);
    if (l.title.trim() === '') bad.push(`${l.id}: empty title`);
    for (const t of [...l.lines, l.ps ?? '']) {
      if (/\bgems?\b|\bSAVE\b|\bflag\b|\bGameAPI\b/i.test(t)) bad.push(`${l.id}: internal wording in "${t}"`);
    }
  });
  return bad;
}
