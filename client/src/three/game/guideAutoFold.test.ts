import { describe, expect, it } from 'vitest';
import { autoFoldNow, autoFoldStep, type AutoFoldState } from './guideAutoFold.ts';

const closed: AutoFoldState = { open: false, autoOpened: false, shownFor: null };

describe('guide card auto fold (FIXLIST tester 3 Dec evening #4)', () => {
  it('a new step during the hold-open unfolds the card and starts the fold timer', () => {
    const r = autoFoldStep(closed, true, false, 'tap_guest');
    expect(r.next).toEqual({ open: true, autoOpened: true, shownFor: 'tap_guest' });
    expect(r.startTimer).toBe(true);
  });

  it('after the timer or a player action the card folds and the same step never unfolds it again', () => {
    const opened = autoFoldStep(closed, true, false, 'tap_guest').next;
    const folded = autoFoldNow(opened);
    expect(folded.open).toBe(false);
    const again = autoFoldStep(folded, true, false, 'tap_guest');
    expect(again.next.open).toBe(false);
    expect(again.startTimer).toBe(false);
  });

  it('the next step unfolds it again', () => {
    const folded = autoFoldNow(autoFoldStep(closed, true, false, 'a').next);
    expect(autoFoldStep(folded, true, false, 'b').next.open).toBe(true);
  });

  it('once the hold-open ends (first pour done) an auto-opened card folds: it never stays open through the serve', () => {
    const opened = autoFoldStep(closed, true, false, 'pour').next;
    expect(autoFoldStep(opened, false, false, 'serve').next.open).toBe(false);
  });

  it('away from the tavern or under a panel nothing unfolds and an auto-opened card folds', () => {
    expect(autoFoldStep(closed, true, true, 'a').next.open).toBe(false);
    const opened = autoFoldStep(closed, true, false, 'a').next;
    expect(autoFoldStep(opened, true, true, 'a').next.open).toBe(false);
  });

  it('a card the player opened is never folded by the timer or the hold end', () => {
    const mine: AutoFoldState = { open: true, autoOpened: false, shownFor: null };
    expect(autoFoldNow(mine).open).toBe(true);
    expect(autoFoldStep(mine, false, false, 'x').next.open).toBe(true);
    const r = autoFoldStep(mine, true, false, 'x');
    expect(r.next.open).toBe(true);
    expect(r.startTimer).toBe(false);
  });
});
