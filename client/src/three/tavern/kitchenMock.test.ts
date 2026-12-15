import { describe, expect, it } from 'vitest';
import { APART, COMPACT, MOCK_COLS, MOCK_ROWS, guestsKeptOut, mockOf, mockPath, mockRoutes, wallBetween } from './kitchenMock.ts';

describe('kitchen box mock (15 Dec)', () => {
  it('maps are 18 x 16 cells', () => {
    for (const m of [APART, COMPACT]) {
      expect(m.zones.length).toBe(MOCK_ROWS);
      expect(m.things.length).toBe(MOCK_ROWS);
      for (const row of [...m.zones, ...m.things]) expect(row.length).toBe(MOCK_COLS);
    }
  });

  it('the URL word picks a layout, no word picks none', () => {
    expect(mockOf(null)).toBeNull();
    expect(mockOf('')).toBe(APART);
    expect(mockOf('1')).toBe(APART);
    expect(mockOf('compact')).toBe(COMPACT);
  });

  it('every route of both layouts has a way', () => {
    for (const m of [APART, COMPACT]) for (const r of mockRoutes(m)) expect(r.cells, `${m.id}: ${r.label}`).not.toBeNull();
  });

  it('guests never reach the stove, the barrel or the hatch', () => {
    expect(guestsKeptOut(APART)).toBe(true);
    expect(guestsKeptOut(COMPACT)).toBe(true);
  });

  it('apart: the kitchen and the brewhouse are walled off from the hall except at their gates', () => {
    // Kitchen bottom row (5) against the staff strip (6): wall at x 14, open at the kitchen door x 12 and the hatch x 10.
    expect(wallBetween(APART, 14, 5, 0, 1)).toBe(true);
    expect(wallBetween(APART, 12, 5, 0, 1)).toBe(false);
    expect(wallBetween(APART, 10, 5, 0, 1)).toBe(false);
    // Brewhouse: wall at x 1, gate at x 3.
    expect(wallBetween(APART, 1, 5, 0, 1)).toBe(true);
    expect(wallBetween(APART, 3, 5, 0, 1)).toBe(false);
    // A guest walking from the hall next to the brewhouse cannot step in.
    expect(mockPath(APART, 'guest', { c: 0, r: 6 }, [{ c: 0, r: 5 }])).toBeNull();
  });

  it('compact keeps one open room (no wall along the bar)', () => {
    expect(wallBetween(COMPACT, 6, 5, 0, 1)).toBe(false);
  });
});
