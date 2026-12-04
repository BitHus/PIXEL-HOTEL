import { describe, expect, it } from 'vitest';
import { BUILD_CELL, SQUARE_H, SQUARE_W } from './config.ts';
import {
  buildingCols, buildingRows, onSquareArch, onSquareHotelDoor, onSquareTavernDoor, squareArrival, squareGrid, squarePath, squareScene, STALLS, TOWN,
} from './square.ts';
import { SQUARE_FESTIVALS } from './squareFestival.ts';
import { carnivalTownExit, carnivalTownExitRect, onCarnivalTownExit } from './carnivalGrounds.ts';
import { CARNIVAL_ENABLED } from './config.ts';
import {
  boxesOverlap, CARNIVAL_EXIT_LABEL, exitLegend, exitText, exitWalk, isCarnivalExit, fountainRect, houseTipBox, LABEL_GAP, layoutLabels, MAP_PX, onPlaza, stallShortLabel, townBoardLayout, townExits, townExitWalk,
  townFestivalMarks, townHere, townMap, townPaved, townPct, townPin, townPinStall, townPins, townRoads, townSpots, type LabelAsk, type PxBox,
} from './townMap.ts';

describe('TOWN MAP slice 1: the layout', () => {
  it('the town is the big map (48 x 36) with 4 exits on its four edges', () => {
    expect(SQUARE_W).toBe(48);
    expect(SQUARE_H).toBe(36);
    // TM5: the data may carry MORE exits (a later slice adds one without code); the four town-edge ones stay.
    const ids = TOWN.exits.map((e) => e.id as string);
    for (const id of ['north', 'south', 'west', 'east']) {
      expect(ids, id).toContain(id);
      const e = TOWN.exits.find((x) => x.id === id)!;
      expect(e.col === 0 || e.col === SQUARE_W || e.row === 0 || e.row === SQUARE_H, id).toBe(true);
    }
    // West and east are roads for later; north (Grand Hotel) and south (the arch) work.
    expect(townExitWalk('west')).toBeNull();
    expect(townExitWalk('east')).toBeNull();
    expect(onSquareArch(townExitWalk('south')!)).toBe(true);
    expect(onSquareHotelDoor(townExitWalk('north')!)).toBe(true);
  });

  it('roads and the plaza are paved; no house or stall stands on a road', () => {
    expect(townRoads().length).toBe(TOWN.streets.length + 4);
    expect(onPlaza(TOWN.plaza.col, TOWN.plaza.row)).toBe(true);
    expect(townPaved(0, 18)).toBe(true); // the west street
    expect(townPaved(5, 5)).toBe(false);
    const roads = townRoads();
    const onRoad = (c: number, r: number): boolean => roads.some((x) => c >= x.c && c < x.c + x.w && r >= x.r && r < x.r + x.h);
    for (const b of TOWN.buildings)
      for (let dc = 0; dc < buildingCols(b.typeId); dc++) for (let dr = 0; dr < buildingRows(b.typeId); dr++) expect(onRoad(b.col + dc, b.row + dr), `${b.name}`).toBe(false);
    for (const s of STALLS) for (let dc = 0; dc < 3; dc++) for (let dr = 0; dr < 2; dr++) expect(onRoad(s.cell.c + dc, s.cell.r + dr) || onPlaza(s.cell.c + dc, s.cell.r + dr), s.id).toBe(false);
  });

  it('every house lies inside the town and no two pieces share a cell', () => {
    const sc = squareScene();
    const taken = new Map<string, number>();
    for (const it of sc.items) {
      const k = `${it.x},${it.y}`;
      taken.set(k, (taken.get(k) ?? 0) + 1);
    }
    for (const b of TOWN.buildings) {
      expect(b.col).toBeGreaterThanOrEqual(0);
      expect(b.row).toBeGreaterThanOrEqual(0);
      expect(b.col + buildingCols(b.typeId)).toBeLessThanOrEqual(SQUARE_W);
      expect(b.row + buildingRows(b.typeId)).toBeLessThanOrEqual(SQUARE_H);
    }
    expect(TOWN.buildings.filter((b) => b.typeId === 'town_tavern')).toHaveLength(1);
    expect(sc.items.filter((i) => i.typeId.startsWith('town_'))).toHaveLength(TOWN.buildings.length);
  });
});

describe('TOWN MAP slice 1: pins', () => {
  const sc = squareScene();
  const grid = squareGrid(sc);
  const from = squareArrival();

  it('one pin per stall plus the fountain, the board, your tavern and the Grand Hotel', () => {
    const pins = townPins();
    expect(pins.filter((p) => p.kind === 'stall')).toHaveLength(STALLS.length);
    for (const id of ['fountain', 'board', 'tavern', 'hotel']) expect(townPin(id), id).not.toBeNull();
    expect(new Set(pins.map((p) => p.id)).size).toBe(pins.length);
    expect(townPinStall('seed_barrow')).toBe('seed_barrow');
    expect(townPinStall('fountain')).toBeNull();
  });

  it('every pin sits on the map and its walk target is reachable from the arrival', () => {
    for (const p of townPins()) {
      expect(p.col).toBeGreaterThanOrEqual(0);
      expect(p.col).toBeLessThanOrEqual(SQUARE_W);
      expect(p.row).toBeGreaterThanOrEqual(0);
      expect(p.row).toBeLessThanOrEqual(SQUARE_H);
      expect(squarePath(sc, from, p.walkTo, grid), p.id).not.toBeNull();
    }
    expect(onSquareTavernDoor(townPin('tavern')!.walkTo)).toBe(true);
    expect(onSquareHotelDoor(townPin('hotel')!.walkTo)).toBe(true);
    // The arrival never stands on a door.
    expect(onSquareTavernDoor(from)).toBe(false);
  });

  it('the fountain is 4 x 4 cells in the plaza middle', () => {
    const f = fountainRect()!;
    expect(f.w).toBe(4);
    expect(f.h).toBe(4);
    expect(f.c + f.w / 2).toBe(TOWN.plaza.col);
    expect(f.r + f.h / 2).toBe(TOWN.plaza.row);
  });
});

describe('TOWN MAP slice 1: map maths', () => {
  it('cells and room points map to percent, clamped', () => {
    expect(townPct(0, 0)).toEqual({ x: 0, y: 0 });
    expect(townPct(SQUARE_W, SQUARE_H)).toEqual({ x: 100, y: 100 });
    expect(townPct(SQUARE_W / 2, SQUARE_H / 2)).toEqual({ x: 50, y: 50 });
    expect(townPct(-3, 99)).toEqual({ x: 0, y: 100 });
    expect(townHere({ x: (SQUARE_W / 4) * BUILD_CELL, y: (SQUARE_H / 4) * BUILD_CELL })).toEqual({ x: 25, y: 25 });
  });

  it('the view is complete and stable', () => {
    const v = townMap();
    expect(v.w).toBe(SQUARE_W);
    expect(v.buildings).toHaveLength(TOWN.buildings.length);
    expect(v.stalls).toHaveLength(STALLS.length);
    expect(v.exits).toHaveLength(TOWN.exits.length);
    expect(v.exits.length).toBeGreaterThanOrEqual(4);
    expect(townMap()).toEqual(v);
  });
});

// ---- TM5 MAP POLISH ----
/** The test's text ruler: 6 px a letter + 8 px padding (big type: 7 px a letter). */
const measure = (text: string, big: boolean): number => text.length * (big ? 7 : 6) + 8;
const PHONE = { w: 328, h: 246 }; // the board on a 360 px wide phone (4:3)
const WIDE = { w: 640, h: 480 };
const inside = (b: PxBox, board: { w: number; h: number }): boolean => b.x >= LABEL_GAP && b.y >= LABEL_GAP && b.x + b.w <= board.w - LABEL_GAP && b.y + b.h <= board.h - LABEL_GAP;

describe('TM5: exits come from the data, any number of them', () => {
  it('the data exits pass through unchanged and walk as before', () => {
    const ex = townExits();
    expect(ex.map((e) => e.id)).toEqual(TOWN.exits.map((e) => e.id));
    for (const e of ex) expect(e.label.length, e.id).toBeGreaterThan(0);
    expect(exitText({ label: 'West road', open: false })).toBe('West road (later)');
    expect(exitText({ label: 'Travel map', open: true })).toBe('Travel map');
  });

  it('a new exit in the data appears without code: open walks to its edge cell (or its walk cell), closed walks nowhere', () => {
    const more = [...TOWN.exits, { id: 'carnival', label: 'Carnival', col: 48, row: 9, dir: 'right', open: true }, { id: 'docks', label: 'Docks', col: 10, row: 36, open: false }];
    const ex = townExits(more);
    expect(ex).toHaveLength(TOWN.exits.length + 2);
    const carnival = ex.find((e) => e.id === 'carnival')!;
    expect(exitWalk(carnival)).toEqual({ x: 47 * BUILD_CELL + BUILD_CELL / 2, y: 9 * BUILD_CELL + BUILD_CELL / 2 });
    expect(exitWalk({ ...carnival, walk: { col: 40, row: 9 } })).toEqual({ x: 40 * BUILD_CELL + BUILD_CELL / 2, y: 9 * BUILD_CELL + BUILD_CELL / 2 });
    const docks = ex.find((e) => e.id === 'docks')!;
    expect(docks.dir).toBe('down'); // no dir in the data: the nearest edge
    expect(exitWalk(docks)).toBeNull();
    expect(townExitWalk('nowhere')).toBeNull();
    // The map lays them out like the others: a spot on the board and a word.
    const lay = townBoardLayout(WIDE, measure, null, ex);
    expect(lay.exits).toHaveLength(ex.length);
    expect(lay.labels.find((l) => l.id === 'exit:carnival')?.text).toBe('Carnival');
    expect(lay.labels.find((l) => l.id === 'exit:docks')?.text).toBe('Docks (later)');
  });

  it('broken entries are dropped or made safe', () => {
    const ex = townExits([null, { id: '' }, { id: 'a', col: 'x', row: 1 }, { id: 'b', col: 99, row: -4, dir: 'sideways' }, { id: 'b', col: 1, row: 1 }]);
    expect(ex).toHaveLength(1);
    expect(ex[0]).toMatchObject({ id: 'b', label: 'b', col: SQUARE_W, row: 0, open: false });
    expect(['up', 'right']).toContain(ex[0]!.dir);
  });
});

describe('TM5: the label rule', () => {
  it('labels never overlap each other, a dot or an arrow, and are never clipped (phone and wide, with and without the avatar dot)', () => {
    for (const board of [PHONE, WIDE, { w: 280, h: 210 }, { w: 420, h: 315 }, { w: 900, h: 675 }]) {
      for (const here of [null, { x: board.w / 2, y: board.h / 2 }, { x: 40, y: 80 }]) {
        const lay = townBoardLayout(board, measure, here);
        const dots: PxBox[] = [
          ...lay.pins.map((s) => ({ x: s.x - MAP_PX.pin, y: s.y - MAP_PX.pin, w: 2 * MAP_PX.pin, h: 2 * MAP_PX.pin })),
          ...lay.exits.map((s) => ({ x: s.x - MAP_PX.exit, y: s.y - MAP_PX.exit, w: 2 * MAP_PX.exit, h: 2 * MAP_PX.exit })),
        ];
        lay.labels.forEach((a, i) => {
          expect(inside(a, board), `${a.id} on ${board.w}`).toBe(true);
          expect(a.w).toBe(measure(a.text, a.id === 'tavern' || a.id === 'hotel'));
          for (const d of dots) expect(boxesOverlap(a, d), `${a.id} over a dot on ${board.w}`).toBe(false);
          lay.labels.slice(i + 1).forEach((b) => expect(boxesOverlap(a, b), `${a.id} x ${b.id} on ${board.w}`).toBe(false));
        });
        expect(new Set(lay.labels.map((l) => l.id)).size).toBe(lay.labels.length);
      }
    }
  });

  it('is deterministic', () => {
    expect(townBoardLayout(PHONE, measure, { x: 100, y: 100 })).toEqual(townBoardLayout(PHONE, measure, { x: 100, y: 100 }));
  });

  it('at the arrival (by the arch) the avatar word and the way out both show their words, on the phone too', () => {
    const a = squareArrival();
    for (const board of [PHONE, WIDE]) {
      const here = { x: (a.x / BUILD_CELL / SQUARE_W) * board.w, y: (a.y / BUILD_CELL / SQUARE_H) * board.h };
      const ids = townBoardLayout(board, measure, here).labels.map((l) => l.id);
      expect(ids).toContain('here');
      expect(ids).toContain('exit:south');
    }
  });

  it('the wide board names every stall with its short word; the phone hides stalls first, never the big places', () => {
    const wide = townBoardLayout(WIDE, measure);
    const ids = new Set(wide.labels.map((l) => l.id));
    for (const s of STALLS) expect(ids.has(s.id), s.id).toBe(true);
    expect(wide.labels.find((l) => l.id === 'seed_barrow')!.text).toBe('Seed Barrow');
    const phone = townBoardLayout(PHONE, measure);
    const pid = new Set(phone.labels.map((l) => l.id));
    for (const id of ['tavern', 'hotel', 'fountain']) expect(pid.has(id), id).toBe(true);
    const stallsShown = STALLS.filter((s) => pid.has(s.id)).length;
    expect(stallsShown).toBeLessThan(STALLS.length);
    expect(stallsShown).toBeGreaterThan(0);
  });

  it('priority wins the room; a label that fits nowhere hides', () => {
    const ask = (id: string, priority: number): LabelAsk => ({ id, x: 50, y: 50, r: 5, priority, options: [{ text: id, w: 96, h: 12 }] });
    // A 100 px board: a 96 px label fits only below or above (right / left would leave the board), so the third ask hides.
    const out = layoutLabels({ w: 100, h: 100 }, [ask('c', 3), ask('a', 1), ask('b', 2)]);
    expect(out.map((l) => [l.id, l.side])).toEqual([['a', 'below'], ['b', 'above']]);
    // A second, shorter text is the fallback.
    const two = layoutLabels({ w: 60, h: 60 }, [{ id: 'x', x: 30, y: 30, r: 5, priority: 0, options: [{ text: 'A long sign', w: 80, h: 12 }, { text: 'Sign', w: 30, h: 12 }] }]);
    expect(two[0]?.text).toBe('Sign');
    // An obstacle below pushes the label above.
    const up = layoutLabels({ w: 100, h: 100 }, [ask('a', 1)], [{ x: 0, y: 56, w: 100, h: 20 }]);
    expect(up[0]?.side).toBe('above');
    expect(layoutLabels({ w: 20, h: 20 }, [ask('a', 1)])).toEqual([]);
  });

  it('short stall words drop a leading The', () => {
    expect(stallShortLabel('The Seed Barrow')).toBe('Seed Barrow');
    expect(stallShortLabel('Plank & Peg')).toBe('Plank & Peg');
  });

  it('spots: every dot is whole on the board; a pin steps clear of an exit arrow', () => {
    for (const board of [PHONE, WIDE]) {
      const s = townSpots(board);
      for (const p of s.pins) {
        expect(p.x).toBeGreaterThanOrEqual(MAP_PX.pinEdge);
        expect(p.x).toBeLessThanOrEqual(board.w - MAP_PX.pinEdge);
        expect(p.y).toBeGreaterThanOrEqual(MAP_PX.pinEdge);
        expect(p.y).toBeLessThanOrEqual(board.h - MAP_PX.pinEdge);
        for (const e of s.exits) expect(Math.max(Math.abs(p.x - e.x), Math.abs(p.y - e.y)), `${p.id} x ${e.id}`).toBeGreaterThanOrEqual(MAP_PX.pin + MAP_PX.exit);
      }
      for (let i = 0; i < s.pins.length; i++)
        for (let j = i + 1; j < s.pins.length; j++) expect(Math.hypot(s.pins[i]!.x - s.pins[j]!.x, s.pins[i]!.y - s.pins[j]!.y), `${s.pins[i]!.id} x ${s.pins[j]!.id}`).toBeGreaterThan(MAP_PX.pin);
    }
  });

  it('a house tooltip stays on the board, also for a house in a corner', () => {
    for (const b of townMap().buildings) {
      const x = ((b.rect.c + b.rect.w / 2) / SQUARE_W) * PHONE.w;
      const y = ((b.rect.r + b.rect.h / 2) / SQUARE_H) * PHONE.h;
      const tip = houseTipBox(PHONE, x, y, measure(b.name, false), 20);
      expect(tip, b.name).not.toBeNull();
      expect(inside(tip!, PHONE), b.name).toBe(true);
    }
  });
});

describe('TM5: houses and festival marks', () => {
  it('every house has a name; the signed houses carry their trade mark, your tavern none', () => {
    const v = townMap();
    for (const b of v.buildings) expect(b.name.length).toBeGreaterThan(0);
    expect(v.buildings.filter((b) => b.sign !== null).map((b) => b.sign).sort()).toEqual(TOWN.buildings.filter((b) => b.sign && b.typeId !== 'town_tavern').map((b) => b.sign!).sort());
    expect(v.buildings.find((b) => b.tavern)!.sign).toBeNull();
  });

  it('no festival = no marks; every festival of the data gives marks on the town', () => {
    expect(townFestivalMarks(null)).toBeNull();
    for (const f of SQUARE_FESTIVALS) {
      const m = townFestivalMarks(f)!;
      expect(m.name).toBe(f.name);
      expect(m.snow).toBe(f.snow);
      expect(m.flakes.length > 0).toBe(f.snow);
      for (const k of m.flakes) expect(k.col >= 0 && k.col <= SQUARE_W && k.row >= 0 && k.row <= SQUARE_H).toBe(true);
      if (f.tree) expect(m.tree).toEqual(f.tree);
      for (const c of [...m.bulbs, ...m.garland]) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
      expect(townFestivalMarks(f)).toEqual(m);
    }
    const mid = townFestivalMarks(SQUARE_FESTIVALS.find((f) => f.season === 'midwinter')!)!;
    expect(mid.tree).not.toBeNull();
    expect(mid.sign?.text).toBe('Midwinter Lights');
    // A mark off the town is dropped, not drawn outside the board.
    expect(townFestivalMarks({ ...SQUARE_FESTIVALS[0]!, tree: { col: 99, row: 2 } })!.tree).toBeNull();
  });
});

describe('L2c: the road to the carnival on the town map (the exit with to: carnival)', () => {
  const WIDE_BOARD = { w: 640, h: 480 };
  const measure = (t: string): number => t.length * 7 + 8;
  const id = carnivalTownExit()!.id;

  it('carnival off: the exit is exactly the data (a grey road for later that walks nowhere)', () => {
    const raw = TOWN.exits.find((e) => e.id === id)!;
    const off = townExits(TOWN.exits, false).find((e) => e.id === id)!;
    expect(off).toMatchObject({ label: raw.label, open: false, to: 'carnival' });
    expect(exitText(off)).toBe(`${raw.label} (later)`);
    expect(exitWalk(off)).toBeNull();
    expect(townExitWalk(id, false)).toBeNull();
    expect(townMap(false).exits.find((e) => e.id === id)!.open).toBe(false);
    expect(exitLegend(townExits(TOWN.exits, false)).map((r) => r.kind)).toEqual(['open', 'later']);
  });

  it('the shipped default follows the kill switch (off: nothing changes for anyone)', () => {
    expect(CARNIVAL_ENABLED).toBe(false);
    expect(townExits()).toEqual(townExits(TOWN.exits, false));
    expect(townMap().exits).toEqual(townMap(false).exits);
    expect(townExitWalk(id)).toBeNull();
  });

  it('carnival on: it is open, reads Carnival, and a tap walks to the middle of the road cells that enter the grounds', () => {
    const on = townExits(TOWN.exits, true).find((e) => e.id === id)!;
    expect(isCarnivalExit(on)).toBe(true);
    expect(on).toMatchObject({ label: CARNIVAL_EXIT_LABEL, open: true });
    expect(exitText(on)).toBe('Carnival');
    const r = carnivalTownExitRect()!;
    const mid = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    expect(exitWalk(on)).toEqual(mid);
    expect(townExitWalk(id, true)).toEqual(mid);
    expect(onCarnivalTownExit(townExitWalk(id, true)!)).toBe(true);
    // The walk has a path from the town's arrival point.
    const scene = squareScene();
    expect(squarePath(scene, squareArrival(), mid, squareGrid(scene))).not.toBeNull();
    // Only that exit changes: every other exit is the same with the carnival on or off.
    const others = (c: boolean) => townExits(TOWN.exits, c).filter((e) => e.id !== id);
    expect(others(true)).toEqual(others(false));
    // Passing the views through again (the panel does) keeps them.
    expect(townExits(townMap(true).exits, true)).toEqual(townMap(true).exits);
  });

  it('carnival on: the board shows the word Carnival at the arrow and the legend names the road', () => {
    const ex = townExits(TOWN.exits, true);
    const lay = townBoardLayout(WIDE_BOARD, measure, null, ex);
    expect(lay.labels.find((l) => l.id === `exit:${id}`)?.text).toBe('Carnival');
    expect(exitLegend(ex)).toEqual([
      { kind: 'open', word: 'Way out: open' },
      { kind: 'carnival', word: 'Road to the carnival' },
      { kind: 'later', word: 'Way out: later' },
    ]);
    expect(exitLegend([{ open: true, to: 'carnival' }]).map((r) => r.kind)).toEqual(['carnival']);
  });

  it('the road is data: moved to another edge it still walks to its own cells; a walk cell in the data wins', () => {
    const moved = townExits([{ id: 'w', label: 'West road', col: 0, row: 19, dir: 'left', open: false, to: 'carnival' }], true)[0]!;
    expect(moved.open).toBe(true);
    expect(exitWalk(moved)).toEqual({ x: BUILD_CELL / 2, y: 19 * BUILD_CELL });
    expect(exitWalk({ ...moved, walk: { col: 3, row: 19 } })).toEqual({ x: 3 * BUILD_CELL + BUILD_CELL / 2, y: 19 * BUILD_CELL + BUILD_CELL / 2 });
    // An exit that leads elsewhere is never opened by the carnival.
    expect(townExits([{ id: 'x', label: 'Docks', col: 0, row: 5, dir: 'left', open: false, to: 'docks' }], true)[0]!.open).toBe(false);
  });
});
