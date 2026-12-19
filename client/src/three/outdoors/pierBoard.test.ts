import { describe, expect, it } from 'vitest';
import { createRoom, doorX, isPierCell, isWaterCell, LAKE_PIER } from '@pixel-hotel/shared';
import { OLD_ONE_RING } from './oldOnePath.ts';
import { parkPlan } from './parkPlan.ts';
import { PIER_BOARD, pierBoardPosts } from './pierBoard.ts';
import { FROG_PAD, SKIP_PILE, SKIP_STAND } from './pondJoys.ts';

const room = createRoom(1, 'lakeside', 1, 1, 'lakeside');
const plan = parkPlan(room.w / 32, room.h / 32, doorX(room) / 32);
const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('pier board placement', () => {
  it('both posts stand in water cells (blocked to walking), never on the deck', () => {
    for (const p of pierBoardPosts()) {
      const c = Math.floor(p.x);
      const r = Math.floor(p.z);
      expect(isWaterCell(c, r), `${p.x},${p.z}`).toBe(true);
      expect(isPierCell(c, r)).toBe(false);
    }
  });

  it('right beside the pier deck, on its north side (behind a player on the deck, never in front)', () => {
    const north = LAKE_PIER.y / 32;
    expect(PIER_BOARD.z).toBeLessThan(north);
    expect(north - PIER_BOARD.z).toBeLessThan(0.3);
    expect(PIER_BOARD.x).toBeGreaterThan(LAKE_PIER.x / 32);
    expect(PIER_BOARD.x).toBeLessThan((LAKE_PIER.x + LAKE_PIER.w) / 32);
    expect(isPierCell(Math.floor(PIER_BOARD.x), Math.floor(north))).toBe(true);
  });

  it('clear of the Old One ring, the frog, the pebbles and the park dressing', () => {
    for (const p of pierBoardPosts()) expect(p.x).toBeLessThan(OLD_ONE_RING.cx - OLD_ONE_RING.rx);
    for (const s of [FROG_PAD, SKIP_PILE, SKIP_STAND, ...plan.lamps, ...plan.benches]) expect(dist(PIER_BOARD, s)).toBeGreaterThan(1);
    for (const s of plan.stops) expect(dist(PIER_BOARD, s)).toBeGreaterThan(0.5);
  });
});
