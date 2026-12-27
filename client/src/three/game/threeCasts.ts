import { weeklyFish } from './fishGoal.ts';

export interface ThreeCastRound {
  readonly target: ReturnType<typeof weeklyFish>;
  readonly tries: number;
  readonly best: number;
  readonly pending: boolean;
  readonly done: boolean;
}

export function threeCastText(round: ThreeCastRound): string {
  const score = round.best ? ` · Best ${round.best} cm` : round.done ? ' · No match' : '';
  return `${round.tries}/3 casts${score}`;
}

/** Use the accepted line's snapshot, even when the weekly species changes during a cast. */
export function threeCastWait(line: ThreeCastRound): string {
  const best = line.best ? ' - Beat ' + line.best + ' cm' : '';
  return line.target.name + ' ' + line.tries + '/3' + best;
}

export function catchBadge(round: ThreeCastRound | null, id: string, now: number): string | undefined {
  const weekly = weeklyFish(now).id;
  if (round && round.target.id !== weekly) {
    if (round.target.id === id) return 'Round target';
    if (weekly === id) return 'This week, outside round';
  }
  return weekly === id ? 'Fish of the week' : undefined;
}

/** One voluntary outing, independent of the saved species records. Retry takes the current week's target. */
export class ThreeCasts {
  private current: ThreeCastRound | null = null;

  get round(): ThreeCastRound | null { return this.current; }

  start(now = Date.now()): ThreeCastRound {
    return this.current = { target: weeklyFish(now), tries: 0, best: 0, pending: false, done: false };
  }

  /** A delayed toast must never replace a new round or reactivate a cleared goal. */
  retry(result: ThreeCastRound, now = Date.now()): ThreeCastRound | null {
    return result === this.current && result.done ? this.start(now) : null;
  }

  clear(): void { this.current = null; }

  /** Reserve only once fishStart accepts the cast. The snapshot also identifies this particular line. */
  accept(round = this.current): ThreeCastRound | null {
    if (!round || round !== this.current || round.done || round.pending) return null;
    return this.current = { ...round, tries: round.tries + 1, pending: true };
  }

  /** A miss or cancellation uses the reservation. Only a banked target fish can change the score.
   *  A chest on the line gives the cast back: no fish could bite on it. */
  finish(line: ThreeCastRound | null, caught: { id: string; cm: number | null } | null, chest = false): ThreeCastRound | null {
    if (!line?.pending || line !== this.current) return null;
    if (chest) return this.current = { ...line, tries: line.tries - 1, pending: false };
    const cm = caught?.id === line.target.id && caught.cm !== null && Number.isFinite(caught.cm) ? caught.cm : 0;
    return this.current = { ...line, best: Math.max(line.best, cm), pending: false, done: line.tries === 3 };
  }
}

export const threeCasts = new ThreeCasts();
