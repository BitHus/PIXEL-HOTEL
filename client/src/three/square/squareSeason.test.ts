import { describe, expect, it } from 'vitest';
import { applyChange, createNewPlayer, dogView, MIDWINTER_TICKET, midwinterStallView, squareGrid, squareView } from '@pixel-hotel/shared';
import { squareSeasonChanged, squareVisit } from './squareSeason.ts';

const fresh = createNewPlayer(undefined, 0);
const buyer = applyChange(fresh, { reason: 'debug', materials: { [MIDWINTER_TICKET]: 20 } }, 0)!;
const visit = (at: number, state = buyer) => squareVisit({
  getSquare: async () => squareView(state, at),
  getMidwinterStall: async () => midwinterStallView(state, at),
  getDog: async () => dogView(state, at),
}, false);

describe('square across UTC midnights', () => {
  it('takes down the lights first, then frees the booth cells, then removes the snow', async () => {
    const feast = await visit(Date.UTC(2027, 0, 6) - 1);
    const quiet = await visit(Date.UTC(2027, 0, 6));
    const last = await visit(Date.UTC(2027, 0, 13) - 1);
    const closed = await visit(Date.UTC(2027, 0, 13));
    const thaw = await visit(Date.UTC(2027, 1, 1));
    expect(feast.news).toBe('Midwinter Lights');
    expect(quiet.news).toBeNull();
    expect(quiet.announce).toBe(true);
    const short = applyChange(fresh, { reason: 'debug', materials: { [MIDWINTER_TICKET]: 1 } }, 0)!;
    const noTrade = await visit(Date.UTC(2027, 0, 6), short);
    expect(noTrade.v.festival?.stall).toBeDefined();
    expect(noTrade.announce).toBe(false);
    expect(squareSeasonChanged(feast.v.festival, quiet.v.festival)).toBe(true);
    expect(squareSeasonChanged(quiet.v.festival, last.v.festival)).toBe(false);
    expect(squareSeasonChanged(last.v.festival, closed.v.festival)).toBe(true);
    expect(squareSeasonChanged(closed.v.festival, thaw.v.festival)).toBe(true);
    expect(quiet.v.festival).toMatchObject({ snow: true, tree: null, leftover: true });
    expect(closed.v.festival?.snow).toBe(true);
    expect(thaw.v.festival).toBeNull();
    const { col, row } = feast.v.festival!.stall!;
    const blocked = (v: typeof feast) => {
      const grid = squareGrid(v.next);
      return !!grid.blocked[row * grid.cols + col];
    };
    expect([feast, quiet, last, closed, thaw].map(blocked)).toEqual([true, true, true, false, false]);
    expect(blocked(await visit(Date.UTC(2027, 0, 6), fresh))).toBe(false);
  });
});
