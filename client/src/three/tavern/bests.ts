// YOUR BESTS (2.16b F3 MINIGAME BOARD): the chalk card in the bar's Menu "Tavern fun" fold, one line per minigame's best score.
// Pure formatter, no DOM, no rules. Inputs are the device prefs (mugTowerBest, barrelBowlingBest, bardBeatBest); a 0 means "not played".
// Darts has no stored best yet, so it is not listed (no rewards, no new save field).

export interface BestsInput {
  mugTowerBest: number;
  barrelBowlingBest: number;
  /** BARD'S BEAT best streak; optional so older callers keep working (missing = not played). */
  bardBeatBest?: number;
}

export interface BestLine {
  game: string;
  /** The score as text, or 'not played'. */
  value: string;
  played: boolean;
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** A best score as the card shows it. Non-finite or negative values count as not played. */
export function formatBest(best: number, unit: (n: number) => string): { value: string; played: boolean } {
  const n = Number.isFinite(best) ? Math.max(0, Math.floor(best)) : 0;
  return n > 0 ? { value: unit(n), played: true } : { value: 'not played', played: false };
}

/** The card rows, in the order the Menu rows stand (Mug Tower, Barrel Bowling, Bard's Beat). */
export function bestsLines(p: BestsInput): BestLine[] {
  const tower = formatBest(p.mugTowerBest, (n) => plural(n, 'mug', 'mugs'));
  const bowl = formatBest(p.barrelBowlingBest, (n) => plural(n, 'point', 'points'));
  const bard = formatBest(p.bardBeatBest ?? 0, (n) => `streak of ${plural(n, 'note', 'notes')}`);
  return [
    { game: 'Mug Tower', ...tower },
    { game: 'Barrel Bowling', ...bowl },
    { game: "Bard's Beat", ...bard },
  ];
}

/** Plain text of the whole card, one line per game: "Mug Tower: 12 mugs". */
export function bestsText(p: BestsInput): string {
  return bestsLines(p)
    .map((l) => `${l.game}: ${l.value}`)
    .join('\n');
}
