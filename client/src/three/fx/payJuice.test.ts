// LF3 PAY JUICE: the tip mark, the "+N" pop and the reused flight pose (moneyChips.ts). The beat numbers are gemBeat.test.ts.
import { describe, expect, it } from 'vitest';
import { createNewPlayer } from '@pixel-hotel/shared';
import { tavernApi } from '../../api/tavernApi.ts';
import { perfectPour } from '../../api/tablePayment.ts';
import { chipAt, payPopAt } from './moneyChips.ts';

describe('LF3 pay juice', () => {
  it('links the perfect cue to its own table, even when an equally tipped guest pays first', () => {
    const s = createNewPlayer();
    const spot = { seatUid: 5, seatIndex: 0, x: 100, y: 120, coins: 7, tip: 1, gems: 1, dish: 'root_ale' as const };
    s.tavern.mess = [{ ...spot, id: 1 }, { ...spot, id: 2, seatIndex: 1, x: 150, perfect: true }];
    const { state, events } = tavernApi.autoCollect(s, 1000);
    const payments = events.filter(e => e.t === 'collected');
    expect(payments.map(e => [e.messId, e.spot.x, perfectPour(e), e.gains[0]?.count])).toEqual([[1, 100, false, 8], [2, 150, true, 8]]);
    expect(state.player.wallet.gems - s.player.wallet.gems).toBe(16);
    expect(tavernApi.autoCollect(state, 1100).events).toEqual([]);
  });

  it('the "+N" pops, rises and fades out by the end', () => {
    expect(payPopAt(0).scale).toBeCloseTo(0.5);
    expect(payPopAt(0.15).scale).toBeCloseTo(1.2);
    expect(payPopAt(0.5).opacity).toBe(1);
    expect(payPopAt(1).opacity).toBe(0);
    expect(payPopAt(1).dy).toBeCloseTo(-26);
  });

  it('chipAt writes into the pose it is given (no new object per frame); a bend moves the middle, not the ends', () => {
    const pose = { x: 0, y: 0, scale: 0, opacity: 0 };
    const r = chipAt({ x: 0, y: 300 }, { x: 300, y: 10 }, 0.5, pose);
    expect(r).toBe(pose);
    const bent = chipAt({ x: 0, y: 300 }, { x: 300, y: 10 }, 0.5, undefined, 0.2);
    expect(bent.x).not.toBeCloseTo(pose.x);
    expect(chipAt({ x: 0, y: 300 }, { x: 300, y: 10 }, 1, undefined, 0.2)).toMatchObject({ x: 300, y: 10 });
  });
});
