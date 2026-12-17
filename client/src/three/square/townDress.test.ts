// Owner 4 Dec: no bald-looking heads and no doll standing inside a stall. Every seller and townsperson wears a hat; the seller stands in
// the clear gap behind its counter; no townsfolk stop, stander cell or arrival cell is a blocked cell (a stall, a yard, a house, a prop).
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, folkStops, guestLook, SQUARE_FOLK_MAX, squareFolk, squareGrid, squareScene, STALLS, STALL_D, STALL_W, stallYard, TOWN } from '@pixel-hotel/shared';
import { COUNTER_BACK, COUNTER_FRONT, SELLER_Z, SHELF_FRONT } from './stalls3d.ts';
import { sellerLook, TOWN_HATS, townLook3d } from './townDress3d.ts';

/** Half a doll's depth (its body and arms; world units = cells). */
const DOLL_HALF = 0.34;

describe('town dress and doll spots', () => {
  it('every seller wears a hat that is not a bare crown', () => {
    for (const s of STALLS) {
      const hat = sellerLook(s.seller.role).hat;
      expect(hat, s.id).toBeTruthy();
      expect(['flower_crown', 'circlet']).not.toContain(hat);
    }
  });

  it('every townsperson wears a hat, whatever its look', () => {
    for (let seed = 0; seed < 400; seed++) {
      const hat = townLook3d(guestLook(1000 + seed * 37), seed).hat;
      expect(hat, `seed ${seed}`).toBeTruthy();
      expect(hat).not.toBe('flower_crown');
    }
    for (let day = 0; day < 5; day++) squareFolk(day).forEach((f, i) => expect(townLook3d(guestLook(f.look), f.look + i).hat).toBeTruthy());
    expect(SQUARE_FOLK_MAX).toBeGreaterThan(0);
    expect(new Set(TOWN_HATS).size).toBeGreaterThanOrEqual(5);
  });

  it('a seller stands in the clear gap between the back shelf and the counter, inside its own stall', () => {
    expect(SELLER_Z - DOLL_HALF).toBeGreaterThanOrEqual(SHELF_FRONT);
    expect(SELLER_Z + DOLL_HALF).toBeLessThanOrEqual(COUNTER_BACK);
    expect(COUNTER_FRONT).toBeLessThan(STALL_D);
  });

  it('no townsfolk stop, stander cell or customer cell is a blocked cell', () => {
    const scene = squareScene();
    const grid = squareGrid(scene);
    const blocked = (c: number, r: number): boolean => c < 0 || r < 0 || c >= grid.cols || r >= grid.rows || !!grid.blocked[r * grid.cols + c];
    for (const stop of folkStops()) expect(blocked(Math.floor(stop.at.x / BUILD_CELL), Math.floor(stop.at.y / BUILD_CELL)), `stop ${stop.at.x},${stop.at.y}`).toBe(false);
    for (const st of TOWN.standers) for (const [c, r] of st.cells) expect(blocked(c, r), st.id).toBe(false);
    for (const s of STALLS) for (let i = 0; i < STALL_W; i++) expect(blocked(s.cell.c + i, s.cell.r + STALL_D), `${s.id} customer row`).toBe(false);
    // The stall itself and its yard ARE blocked: nobody walks through a counter.
    for (const s of STALLS) {
      for (let i = 0; i < STALL_W; i++) for (let k = 0; k < STALL_D; k++) expect(blocked(s.cell.c + i, s.cell.r + k), s.id).toBe(true);
      const y = stallYard(s);
      if (y) expect(blocked(y.c, y.r), `${s.id} yard`).toBe(true);
    }
  });

  it('MARKET RING (15 Dec): stalls stand close but apart: at least 1 free lane cell between any two (their yards count)', () => {
    const rect = (s: (typeof STALLS)[number]): { c0: number; c1: number; r0: number; r1: number } => {
      const y = stallYard(s);
      return { c0: Math.min(s.cell.c, y?.c ?? s.cell.c), c1: Math.max(s.cell.c + STALL_W - 1, y?.c ?? 0), r0: s.cell.r, r1: s.cell.r + STALL_D - 1 };
    };
    STALLS.forEach((a, i) => STALLS.slice(i + 1).forEach((b) => {
      const A = rect(a);
      const B = rect(b);
      const gapC = Math.max(B.c0 - A.c1, A.c0 - B.c1) - 1;
      const gapR = Math.max(B.r0 - A.r1, A.r0 - B.r1) - 1;
      expect(Math.max(gapC, gapR), `${a.id} x ${b.id}`).toBeGreaterThanOrEqual(1);
    }));
  });
});
