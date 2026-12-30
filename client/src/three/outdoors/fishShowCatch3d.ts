// D14 FISH TO SHOW, the catch moment (IDEAS K5 + K7): what the catch card and the avatar add to a banked fish. Pure picks come from
// shared/src/fishShow.ts (size stars, the near-record line, how long the fish is held up); the record fanfare reuses audio3d.tune
// (no new sound internals). Called from game/lakePlay3d.ts right where the catch card is shown. Look only: nothing is given.
import { getCatchType, holdUpMs, nearRecord, nearRecordLine, sizeStars, type Rank } from '@pixel-hotel/shared';

/** A short rising fanfare for a new record (notes in Hz, ms), played through audio3d.tune. */
export const RECORD_TUNE: readonly (readonly [number, number])[] = [[784, 90], [988, 90], [1175, 90], [1568, 240]];

/** THE WALL TROPHY (30 Dec): the record's call twice, the second time higher and held. */
export const TROPHY_TUNE: readonly (readonly [number, number])[] = [[784, 100], [988, 100], [1175, 200], [784, 100], [1175, 100], [1568, 180], [1976, 520]];

/** THE DROWNED STAR: slow, up and up, and one long high note. */
export const STAR_TUNE: readonly (readonly [number, number])[] = [[523, 140], [659, 140], [784, 140], [1047, 220], [988, 140], [1175, 140], [1319, 200], [1568, 700]];

export interface CatchMoment {
  /** Size stars for the card (0 = none: a thing). */
  stars: 0 | 1 | 2 | 3;
  /** 'So close! ...' when the catch is just under your best, else null. */
  closeLine: string | null;
  /** A new best that beat an older one (not a first catch): play the record fanfare. */
  fanfare: boolean;
  /** How long the avatar holds the fish up (ms). */
  holdMs: number;
}

/** `oldBest` = your best cm of this species BEFORE the catch (0 = none). */
export function catchMoment(id: string, rank: Rank, cm: number | null, oldBest: number): CatchMoment {
  let type;
  try {
    type = getCatchType(id);
  } catch {
    return { stars: 0, closeLine: null, fanfare: false, holdMs: holdUpMs(rank) };
  }
  const near = nearRecord(oldBest, cm);
  return {
    stars: sizeStars(type, cm),
    closeLine: nearRecordLine(near),
    fanfare: near?.kind === 'record' && oldBest > 0,
    holdMs: holdUpMs(rank),
  };
}

/** The stars as text for the card ('★★☆'). */
export function starText(n: number): string {
  return n <= 0 ? '' : '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
}
