// L2e S2 ONLINE: the town park as a live space (the lakeside walk grid, ten FIXED bench seats).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cellAt, isCellFree } from '../nav.ts';
import { isWatchSpace, parseClientMessage, parseSpaceId } from './live.ts';
import { LIVE_FIXED_SEAT_UID, liveFloorFrom, liveSeat, liveSitWalk, liveSpaceDef, liveWalk } from './liveSpace.ts';

const def = liveSpaceDef('park')!;

describe('live park space', () => {
  it("'park' is a space id and a watch space; a join of it parses", () => {
    expect(parseSpaceId('park')).toBe('park');
    expect(isWatchSpace('park')).toBe(true);
    expect(parseClientMessage(JSON.stringify({ t: 'join', space: 'park', look: { skin: 0, hair: 0, hairStyle: 'x', top: 'x', shirt: 0, bottoms: 'x', legs: 0, shoes: 0 } }))).toBeNull(); // bad look
    expect(parseClientMessage(JSON.stringify({ t: 'watch', space: 'park', v: 1 }))).toEqual({ t: 'watch', space: 'park', v: 1 });
  });

  it('is the lakeside room with no items, ten fixed seats and a walkable arrival', () => {
    expect(def.room.kind).toBe('lakeside');
    expect(def.items).toEqual([]);
    expect(def.seats).toHaveLength(10);
    const a = cellAt(def.grid, def.arrival);
    expect(isCellFree(def.grid, a.c, a.r)).toBe(true);
    expect(liveSpaceDef('park')).toBe(def); // one shared copy
  });

  it('a sit on every seat walks to its stand point, then onto the seat; a wrong uid or index is refused', () => {
    for (let i = 0; i < def.seats!.length; i++) {
      const w = liveSitWalk(def, def.arrival, LIVE_FIXED_SEAT_UID, i);
      expect(w).not.toBeNull();
      const seat = def.seats![i]!;
      expect(w!.path[w!.path.length - 1]).toEqual({ x: seat.x, y: seat.y });
      expect(w!.path[w!.path.length - 2]).toEqual(seat.stand);
      expect(w!.spot.facing).toBe(seat.facing);
    }
    expect(liveSitWalk(def, def.arrival, 5, 0)).toBeNull();
    expect(liveSeat(def, LIVE_FIXED_SEAT_UID, 10)).toBeNull();
    expect(liveSeat(def, 1, 0)).toBeNull();
  });

  it('a walk from a seat plans from its stand point', () => {
    const seat = def.seats![0]!;
    expect(liveFloorFrom(def, seat, { uid: LIVE_FIXED_SEAT_UID, index: 0 })).toEqual(seat.stand);
    expect(liveFloorFrom(def, def.arrival, null)).toBe(def.arrival);
    expect(liveWalk(def, seat.stand, def.arrival)).not.toBeNull();
  });

  it('any walk target: off the map = refused, else every path point stands on a free walk cell (no water, no trunk)', () => {
    fc.assert(
      fc.property(fc.integer({ min: -100, max: def.room.w + 100 }), fc.integer({ min: -100, max: def.room.h + 100 }), (x, y) => {
        const p = liveWalk(def, def.arrival, { x, y });
        if (x < 0 || y < 0 || x > def.room.w || y > def.room.h) return p === null;
        if (!p) return true;
        return p.every((q) => {
          const c = cellAt(def.grid, q);
          return isCellFree(def.grid, c.c, c.r);
        });
      }),
      { numRuns: 300 },
    );
  });
});
