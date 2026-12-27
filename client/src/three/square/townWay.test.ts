import { describe, expect, it } from 'vitest';
import { GUIDE_V2_TEXT_MAX_WORDS, SQUARE_TRAVEL, STALLS, TOWN, townExits, townMap, townPins } from '@pixel-hotel/shared';
import { turnipPrompt } from '../game/guideFocus.ts';
import { createGuideWay, exitWay, pastFountain, pinWay, STALL_WORDS, townRows } from './townWay.ts';

const GATE = { col: 24, row: 29 }; // the arrival by the south arch
const DOOR = { col: 36, row: 4 }; // just out of your tavern
const pin = (id: string) => townPins().find((p) => p.id === id)!;

describe('the way in words', () => {
  it('names every stall by what you see of it, each one different, in a few short words', () => {
    for (const s of STALLS) {
      expect(STALL_WORDS[s.id], s.id).toBeTruthy();
      expect(STALL_WORDS[s.id].length, s.id).toBeLessThanOrEqual(20);
      expect(STALL_WORDS[s.id], s.id).not.toMatch(/sign/); // no boards on the stalls since 27 Dec
    }
    expect(new Set(Object.values(STALL_WORDS)).size).toBe(STALLS.length);
  });

  it('says past the fountain only when the fountain stands between', () => {
    expect(pinWay(GATE, pin('chip_chisel'))).toBe('Past the fountain, the pale stone blocks');
    expect(pinWay(DOOR, pin('seed_barrow'))).toBe('Around the fountain, the green striped rug'); // the seed walk's line (tryNext3d.ts)
    expect(pinWay(GATE, pin('hook_kettle'))).toBe('By the notice board, the blue striped roof'); // the board stands by the plaza's south-west since 22 Dec
    expect(pinWay({ col: 28, row: 22 }, pin('seed_barrow'))).toBe('Close by, the green striped rug');
    expect(pinWay(GATE, pin('hoop_stave'))).toBe('By the canal, the boat of barrels');
    expect(pinWay(GATE, pin('board'))).toBe('On this side of the fountain, under a red roof');
    expect(pinWay(GATE, pin('tinker_rack'))).toBe('On this side of the fountain, the rack of lanterns');
    expect(pinWay(GATE, pin('tavern'))).toBe('Past the fountain, the lit door');
    // Both ways round, and never for a place on your own side of it.
    for (const p of townPins()) for (const from of [GATE, DOOR]) {
      expect(pastFountain(from, p)).toBe(pastFountain(p, from));
      if (pastFountain(from, p)) expect((from.row - 19) * (p.row - 19) + (from.col - 24) * (p.col - 24), p.id).toBeLessThan(0);
    }
  });

  it('the west road really crosses the stone bridge', () => {
    const v = townMap(false, true);
    const west = v.exits.find((e) => e.id === 'west')!;
    const bridge = TOWN.canal!.bridges.find((b) => b.id === 'stone_bridge')!;
    expect(west.row).toBeGreaterThanOrEqual(bridge.r);
    expect(west.row).toBeLessThanOrEqual(bridge.r + bridge.h);
    expect(exitWay(GATE, west)).toBe('Over the stone bridge');
    expect(exitWay({ col: 2, row: 22 }, west)).toBe('Close by');
  });

  it('the list holds every pin once and only the open ways out', () => {
    const rows = townRows(GATE, townPins(), townExits(undefined, false, false));
    expect(rows.filter((r) => r.kind === 'pin')).toHaveLength(townPins().length);
    expect(rows[0]).toMatchObject({ pin: { id: 'tavern' } });
    expect(rows.flatMap((r) => (r.kind === 'exit' ? [r.exit.id] : []))).toEqual(['south']); // north = the Grand Hotel's row
    expect(townRows(GATE, townPins(), townExits(undefined, true, true)).flatMap((r) => (r.kind === 'exit' ? [r.exit.id] : []))).toEqual(['south', 'west', 'east']);
    for (const r of rows) expect(r.way.length).toBeLessThanOrEqual(54);
  });
});

describe('the guide card names the landmark while it is true', () => {
  const line = SQUARE_TRAVEL.tavern;
  it('from the arch: past the fountain; once past it the plain line stays', () => {
    const way = createGuideWay();
    const a = way(line, 'tavern', true, GATE)!;
    expect(a.text).toContain('Past the fountain');
    expect(a.text.split(/\s+/).length).toBeLessThanOrEqual(GUIDE_V2_TEXT_MAX_WORDS);
    expect(a.hint).toBe(line.hint);
    expect(way(line, 'tavern', true, { col: 23, row: 28 })).toBe(a);
    expect(way(line, 'tavern', true, DOOR)).toBe(line);
    expect(way(line, 'tavern', true, GATE)).toBe(line);
    way(line, 'tavern', false, GATE); // a new visit asks again
    expect(way(line, 'tavern', true, GATE)!.text).toContain('Past the fountain');
  });
  it('leaves other trips and other rooms alone', () => {
    const way = createGuideWay();
    expect(way(SQUARE_TRAVEL.lakeside, 'lakeside', true, GATE)).toBe(SQUARE_TRAVEL.lakeside);
    expect(way(line, 'tavern', false, GATE)).toBe(line);
    expect(way(null, null, true, GATE)).toBeNull();
  });
  it('the seed line names the barrow by its sign, short enough for the card', () => {
    const l = turnipPrompt({ count: 0, held: false, open: false }, false, false)!.line;
    expect(l).toContain(STALL_WORDS.seed_barrow.split(' ')[0]);
    expect(l.split(/\s+/).length).toBeLessThanOrEqual(GUIDE_V2_TEXT_MAX_WORDS);
  });
});
