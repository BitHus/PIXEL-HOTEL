import { describe, expect, it } from 'vitest';
import { AISLE_NARROW_SEATS, aisleCheck, aisleLine } from './aisleCheck.ts';
import { DEFAULT_NEW_PLAYER, createNewPlayer } from './newPlayer.ts';
import { withItem } from './tavernTest.ts';
import type { GameState } from './gameState.ts';

const roomOf = (s: GameState) => s.rooms.find((r) => r.id === s.tavern.roomId)!;

describe('D-TR14 aisle check', () => {
  it('a new tavern of every shape has no problem cells', () => {
    for (const shopShape of ['square_shop', 'long', 'l_shape', 'plus', 'wide_hall']) {
      const s = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape }, 0);
      const rep = aisleCheck(roomOf(s), s.items);
      expect(rep.cells, shopShape).toEqual([]);
      expect(rep.line).toBeNull();
    }
  });

  it('a non-tavern room reports nothing', () => {
    const s = createNewPlayer(DEFAULT_NEW_PLAYER, 0);
    const hotel = s.rooms.find((r) => r.kind === 'hotel')!;
    expect(aisleCheck(hotel, s.items).cells).toEqual([]);
  });

  it('a wall of tables across the room cuts the seats behind it off', () => {
    let s = createNewPlayer(DEFAULT_NEW_PLAYER, 0);
    const room = roomOf(s);
    let uid = 900;
    // A full row of 1-cell crates-like blockers: long tables (4 cells) side by side, across the whole width, in the door's row band.
    const rowY = room.h - 160;
    for (let x = 0; x < room.w + 128; x += 128) s = withItem(s, uid++, 'long_table', x + 64, rowY);
    const rep = aisleCheck(roomOf(s), s.items);
    expect(rep.cells.length).toBeGreaterThan(0);
    expect(rep.cells.some((c) => c.reason === 'seat_cut_off' || c.reason === 'narrow' || c.reason === 'staff_cut_off')).toBe(true);
    expect(rep.line).not.toBeNull();
  });

  it('deterministic and does not mutate the items', () => {
    const s = createNewPlayer(DEFAULT_NEW_PLAYER, 0);
    const before = JSON.stringify(s.items);
    expect(aisleCheck(roomOf(s), s.items)).toEqual(aisleCheck(roomOf(s), s.items));
    expect(JSON.stringify(s.items)).toBe(before);
  });

  it('the toast line names the worst problem first and is short', () => {
    expect(aisleLine([])).toBeNull();
    expect(aisleLine([{ c: 1, r: 1, reason: 'narrow' }])).toContain(String(AISLE_NARROW_SEATS));
    expect(aisleLine([{ c: 1, r: 1, reason: 'narrow' }, { c: 2, r: 1, reason: 'seat_cut_off' }])).toMatch(/seat/);
    expect(aisleLine([{ c: 1, r: 1, reason: 'staff_cut_off' }])).toMatch(/bar/);
  });
});
