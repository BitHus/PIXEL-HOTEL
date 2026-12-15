// D27 SMALL JOYS 2 (IDEAS-14DEC F8): THE TOWN CLOCK STRIKES THE REAL HOUR. While you are on the square, the town hall's clock rings the
// local hour (1 to 12 bell strikes) the moment a new hour begins, with one line ("The town clock strikes six."). The real clock only: a
// forced ?hour=H never strikes, and a tab that slept past an hour strikes nothing (joys2.ts hourStruck). Sound and a line; nothing else.
import { hourOverrideFrom } from '../realm/skyLook.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { audio3d } from '../audio/audio3d.ts';
import { clockLine, clockStrikes, hourStruck } from './joys2.ts';

export interface TownClockHooks {
  /** A short line on screen. */
  say(text: string): void;
  /** ms since 1970 (tests pass their own). */
  now?(): number;
  /** Minutes east of UTC. */
  eastMin?(): number;
}

export function createTownClock(h: TownClockHooks) {
  const now = h.now ?? (() => Date.now());
  const east = h.eastMin ?? (() => -new Date().getTimezoneOffset());
  const forced = typeof location !== 'undefined' && hourOverrideFrom(pageSearch()) !== null;
  let last: number | null = null;
  return {
    /** Each frame on the square. Returns the hour it struck (null = none). */
    update(): number | null {
      const t = now();
      const prev = last;
      last = t;
      if (forced || prev === null) return null;
      const hour = hourStruck(prev, t, east());
      if (hour === null) return null;
      audio3d.joy('clock', clockStrikes(hour));
      h.say(clockLine(hour));
      return hour;
    },
    /** Off the square: the next visit starts fresh (no strike for an hour that began while away). */
    reset(): void {
      last = null;
    },
  };
}
