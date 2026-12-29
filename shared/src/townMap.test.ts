import { describe, expect, it } from 'vitest';
import { footprintRect } from './furniture.ts';
import { BUILD_CELL, SQUARE_H, SQUARE_W } from './config.ts';
import {
  buildingCols, buildingRows, canalCells, isCanalWater, lineCells, onBridge, onSquareArch, onSquareHotelDoor, onSquareTavernDoor, SQUARE_ARCH_COL, SQUARE_BOARD_CELL, SQUARE_HOTEL_DOOR, squareArrival, squareGrid,
  squareLookup, squarePath, squareScene, stallFront, stallYard, STALLS, TOWN, waterRuns,
} from './square.ts';
import { festivalStallFront, SQUARE_FESTIVALS, withFestivalStall } from './squareFestival.ts';
import { carnivalTownArrival, carnivalTownExit, carnivalTownExitRect, onCarnivalTownExit } from './carnivalGrounds.ts';
import { CARNIVAL_ENABLED } from './config.ts';
import {
  boxesOverlap, CARNIVAL_EXIT_LABEL, exitText, exitWalk, isCarnivalExit, fountainRect, houseTipBox, LABEL_GAP, layoutLabels, MAP_PX, mapPx, onPlaza, stallShortLabel, townBoardLayout, townExits, townExitWalk,
  townFestivalMarks, townGround, townHere, townMap, townPaved, townPct, townPin, townPinStall, townPins, townSpots, districtAt, onStreet, streetCells, type LabelAsk, type PxBox,
} from './townMap.ts';

describe('TOWN MAP slice 1: the layout', () => {
  it('pins a waiting chest at a reachable spot with or without Wren', () => {
    const festival = SQUARE_FESTIVALS.find(f => f.stall?.event === 'midwinter')!;
    for (const stall of [festival.stall!, null]) {
      const scene = withFestivalStall(squareScene(), stall ? festival : null);
      const pins = townMap(false, false, stall, true).pins;
      const chest = pins.find(p => p.kind === 'chest')!;
      expect(chest.walkTo).toEqual({ x: chest.col * BUILD_CELL, y: (chest.row + 1) * BUILD_CELL });
      expect(squarePath(scene, squareArrival(), chest.walkTo, squareGrid(scene))).not.toBeNull();
      expect(townPins(stall).some(p => p.kind === 'chest')).toBe(false);
      for (const w of [360, 1280]) {
        const layout = townBoardLayout({ w, h: w * 0.75 }, t => t.length * 7, null, [], {}, stall, true);
        expect(layout.pins.map(p => p.id)).toEqual(pins.map(p => p.id));
      }
    }
  });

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
    // West is a road for later (the park opens it apart); east is the carnival road, open only while the carnival is on (it is in the
    // shipped config since 18 Dec, KEUZE-14DEC 5); north (Grand Hotel) and south (the arch) work.
    expect(townExitWalk('west')).toBeNull();
    expect(townExitWalk('east', false)).toBeNull();
    expect(townExitWalk('east', true)).not.toBeNull();
    expect(onSquareArch(townExitWalk('south')!)).toBe(true);
    expect(onSquareHotelDoor(townExitWalk('north')!)).toBe(true);
  });

  it('streets, bridges and the plaza are paved, water never; no house, stall, yard or prop stands on a street, a bridge or in the water', () => {
    expect(TOWN.streets.length).toBeGreaterThanOrEqual(8);
    expect(onPlaza(TOWN.plaza.col, TOWN.plaza.row)).toBe(true);
    expect(townPaved(0, 21)).toBe(true); // Bridge street at the west gate
    expect(townPaved(47, 14)).toBe(true); // Fair road at the east gate
    expect(townPaved(2, 2)).toBe(false);
    const wet = (c: number, r: number): boolean => isCanalWater(c, r) || onBridge(c, r);
    const clear = (c: number, r: number, what: string): void => {
      expect(onStreet(c, r), `${what} on a street at ${c},${r}`).toBe(false);
      expect(wet(c, r), `${what} on the canal at ${c},${r}`).toBe(false);
    };
    for (const b of TOWN.buildings) for (let dc = 0; dc < b.w; dc++) for (let dr = 0; dr < b.d; dr++) clear(b.col + dc, b.row + dr, b.name);
    for (const s of STALLS) {
      for (let dc = 0; dc < 3; dc++) for (let dr = 0; dr < 2; dr++) {
        clear(s.cell.c + dc, s.cell.r + dr, s.id);
        expect(onPlaza(s.cell.c + dc, s.cell.r + dr), s.id).toBe(false);
      }
      const y = stallYard(s);
      if (y) for (let dr = 0; dr < 2; dr++) clear(y.c, y.r + dr, `${s.id} yard`);
    }
    for (const p of TOWN.props) for (let dc = 0; dc < (p.w ?? 1); dc++) for (let dr = 0; dr < (p.d ?? 1); dr++) clear(p.col + dc, p.row + dr, p.kind);
  });

  it('TM6: a street is a bent line of whole cells: it leaves the plaza at an angle, bends, and stays connected to the plaza', () => {
    // A diagonal stretch covers cells in more than one row AND more than one column per step: Tap lane climbs north-east.
    const tap = TOWN.streets.find((s) => s.id === 'tap_lane')!;
    const cells = [...lineCells(tap.pts, tap.w)].map((k) => k.split(',').map(Number) as [number, number]);
    expect(new Set(cells.map((c) => c[0])).size).toBeGreaterThan(5);
    expect(new Set(cells.map((c) => c[1])).size).toBeGreaterThan(5);
    // A straight 2-wide street is exactly 2 cells wide.
    const straight = lineCells([[24, 0], [24, 4]], 2);
    for (let r = 0; r < 4; r++) expect([...straight].filter((k) => k.endsWith(`,${r}`)).sort()).toEqual([`23,${r}`, `24,${r}`]);
    // Every street cell reaches the plaza through street / plaza / bridge cells (touching by a side or a corner): no orphan stretch.
    const open = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < SQUARE_W && r < SQUARE_H && (onStreet(c, r) || onPlaza(c, r) || onBridge(c, r));
    const seen = new Set<string>([`${TOWN.plaza.col},${TOWN.plaza.row}`]);
    const todo: [number, number][] = [[TOWN.plaza.col, TOWN.plaza.row]];
    while (todo.length > 0) {
      const [c, r] = todo.pop()!;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const k = `${c + dc},${r + dr}`;
        if (seen.has(k) || !open(c + dc, r + dr)) continue;
        seen.add(k);
        todo.push([c + dc, r + dr]);
      }
    }
    for (const k of streetCells()) expect(seen.has(k), `street cell ${k}`).toBe(true);
    // The exits lie on a street.
    for (const e of TOWN.exits) {
      const c = Math.min(SQUARE_W - 1, Math.max(0, e.col - (e.dir === 'right' ? 1 : 0)));
      const r = Math.min(SQUARE_H - 1, Math.max(0, e.row - (e.dir === 'down' ? 1 : 0)));
      expect(townPaved(c, r), e.id).toBe(true);
    }
  });

  it('TM6: the districts each have their own ground; the canal is water except under its bridges, and its runs block', () => {
    expect(new Set(TOWN.districts.map((d) => d.ground)).size).toBeGreaterThanOrEqual(5);
    expect(townGround(TOWN.plaza.col, TOWN.plaza.row - 4)).toBe('plaza');
    expect(townGround(2, 9)).toBe('quay');
    expect(townGround(46, 21)).toBe('brick');
    expect(districtAt(20, 34)?.id).toBe('gate_yard');
    const canal = TOWN.canal!;
    expect(canal.bridges.length).toBeGreaterThanOrEqual(2);
    for (const b of canal.bridges)
      for (let dc = 0; dc < b.w; dc++) for (let dr = 0; dr < b.h; dr++) {
        expect(canalCells().has(`${b.c + dc},${b.r + dr}`), `${b.id} lies on the canal`).toBe(true);
        expect(townGround(b.c + dc, b.r + dr)).toBe('bridge');
        expect(isCanalWater(b.c + dc, b.r + dr)).toBe(false);
      }
    const sc = squareScene();
    const grid = squareGrid(sc);
    let water = 0;
    for (const k of canalCells()) {
      const [c, r] = k.split(',').map(Number) as [number, number];
      if (onBridge(c, r)) expect(grid.blocked[r * grid.cols + c], `bridge ${k} walkable`).toBeFalsy();
      else {
        water++;
        expect(grid.blocked[r * grid.cols + c], `water ${k} blocks`).toBeTruthy();
      }
    }
    expect(waterRuns().reduce((n, x) => n + x.n, 0)).toBe(water);
    // The canal crosses the whole town (north wall to south wall) and the far bank is reached over a bridge.
    expect(canalCells().has(`${canal.gate!.col},0`)).toBe(true);
    expect([...canalCells()].some((k) => k.endsWith(`,${SQUARE_H - 1}`))).toBe(true);
    expect(squarePath(sc, squareArrival(), { x: 2.5 * BUILD_CELL, y: 21.5 * BUILD_CELL }, grid)).not.toBeNull();
  });

  it('every house lies inside the town, has 1 to 3 floors and a block, and no two pieces share a cell', () => {
    const sc = squareScene();
    const taken = new Map<string, string>();
    for (const it of sc.items) {
      const t = squareLookup(it.typeId);
      // SQ1: the fountain's rim seats (square_rim) lie ON the fountain on purpose and block nothing: they take no cell.
      if (!t.blocks) continue;
      // The footprint as it lies (SQ1: plaza benches turned left / right are 1 x 2).
      const fp = footprintRect(it, t);
      const c0 = Math.round(fp.x / BUILD_CELL);
      const r0 = Math.round(fp.y / BUILD_CELL);
      for (let dc = 0; dc < fp.w / BUILD_CELL; dc++) for (let dr = 0; dr < fp.h / BUILD_CELL; dr++) {
        const k = `${c0 + dc},${r0 + dr}`;
        expect(taken.get(k), `${it.typeId} and ${taken.get(k)} share ${k}`).toBeUndefined();
        taken.set(k, it.typeId);
        expect(c0 + dc >= 0 && r0 + dr >= 0 && c0 + dc < SQUARE_W && r0 + dr < SQUARE_H, `${it.typeId} at ${k}`).toBe(true);
      }
    }
    for (const b of TOWN.buildings) {
      expect(b.col).toBeGreaterThanOrEqual(0);
      expect(b.row).toBeGreaterThanOrEqual(0);
      expect(b.col + b.w).toBeLessThanOrEqual(SQUARE_W);
      expect(b.row + b.d).toBeLessThanOrEqual(SQUARE_H);
      expect(buildingCols(b.typeId)).toBe(b.w);
      expect(buildingRows(b.typeId)).toBe(b.d);
      expect(b.floors).toBeGreaterThanOrEqual(1);
      expect(b.floors).toBeLessThanOrEqual(3);
      expect(b.block.length).toBeGreaterThan(0);
    }
    // Owner 4 Dec: too many houses inside the gates (36): the town keeps a lived-in ring but the square, stalls and tavern route breathe;
    // the near land outside the walls carries normal-size houses instead (client three/square/townOutskirts.ts).
    // VILLAGE 22 DEC (owner: a village inside nature): five more made room for orchards, gardens and a grove.
    expect(TOWN.buildings.length).toBeGreaterThanOrEqual(18);
    expect(TOWN.buildings.length).toBeLessThanOrEqual(24);
    expect(TOWN.buildings.filter((b) => b.typeId === 'town_tavern')).toHaveLength(1);
    expect(sc.items.filter((i) => i.typeId.startsWith('town_'))).toHaveLength(TOWN.buildings.length);
    // The foreground (south and east of the default camera) stays low: no 3-floor house in the two southern rows of blocks.
    for (const b of TOWN.buildings.filter((x) => x.row >= 28 && x.col >= 8)) expect(b.floors, b.name).toBeLessThanOrEqual(2);
  });

  it('TM6: nothing blocks a door, a customer row or the notice board; every stall, door, exit, townsfolk stop and stander is reachable', () => {
    const sc = squareScene();
    const grid = squareGrid(sc);
    const from = squareArrival();
    const free = (c: number, r: number): boolean => !grid.blocked[r * grid.cols + c];
    const cellOf = (p: { x: number; y: number }): [number, number] => [Math.floor(p.x / BUILD_CELL), Math.floor(p.y / BUILD_CELL)];
    // Doors: the Grand Hotel (cols 23-24, row 0), your tavern's doorstep, the arch.
    for (const c of [SQUARE_HOTEL_DOOR.col, SQUARE_HOTEL_DOOR.col + SQUARE_HOTEL_DOOR.w - 1]) expect(free(c, 0) && free(c, 1), `hotel door ${c}`).toBe(true);
    for (let c = TOWN.tavernDoor.col; c < TOWN.tavernDoor.col + TOWN.tavernDoor.w; c++) expect(free(c, TOWN.tavernDoor.row) && free(c, TOWN.tavernDoor.row + 1), `tavern door ${c}`).toBe(true);
    for (const c of [SQUARE_ARCH_COL - 1, SQUARE_ARCH_COL]) expect(free(c, SQUARE_H - 1) && free(c, SQUARE_H - 2), `arch ${c}`).toBe(true);
    // Every stall: its three customer cells are free, the middle one reachable.
    for (const s of STALLS) {
      for (let dc = 0; dc < 3; dc++) expect(free(s.cell.c + dc, s.cell.r + 2), `${s.id} customer ${dc}`).toBe(true);
      expect(squarePath(sc, from, stallFront(s.id)!, grid), s.id).not.toBeNull();
    }
    expect(free(SQUARE_BOARD_CELL.col + 1, SQUARE_BOARD_CELL.row + 1)).toBe(true);
    for (const e of townExits(TOWN.exits, true)) {
      const to = exitWalk(e);
      if (!to) continue; // a road for later
      expect(free(...cellOf(to)), `exit ${e.id}`).toBe(true);
      expect(squarePath(sc, from, to, grid), `exit ${e.id}`).not.toBeNull();
    }
    const back = carnivalTownArrival()!;
    expect(free(...cellOf(back)), 'back from the carnival').toBe(true);
    expect(squarePath(sc, from, back, grid)).not.toBeNull();
    for (const s of TOWN.standers)
      for (const c of s.cells) {
        expect(free(c[0], c[1]), `stander ${s.id}`).toBe(true);
        expect(squarePath(sc, from, { x: (c[0] + 0.5) * BUILD_CELL, y: (c[1] + 0.5) * BUILD_CELL }, grid), `stander ${s.id}`).not.toBeNull();
      }
    // A talking pair stands on two neighbouring cells.
    for (const s of TOWN.standers.filter((x) => x.cells.length === 2)) expect(Math.abs(s.cells[0]![0] - s.cells[1]![0]) + Math.abs(s.cells[0]![1] - s.cells[1]![1])).toBe(1);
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

  it('the fountain is 6 x 6 cells in the plaza middle (SQ1: the wide two-tier fountain with its sit rim)', () => {
    const f = fountainRect()!;
    expect(f.w).toBe(6);
    expect(f.h).toBe(6);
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

  it('TOWN MAP ZOOM: at a zoomed size (bigger words and pins) labels still never overlap a dot, each other or the edge', () => {
    const big = (t: string, b: boolean): number => Math.ceil(measure(t, b) * 1.6);
    const sizes = { labelH: 22, bigLabelH: 24, pin: 1.35 };
    const px = mapPx(sizes);
    expect(px.pin).toBe(Math.round(MAP_PX.pin * 1.35));
    for (const board of [{ w: 656, h: 492 }, { w: 1312, h: 984 }, { w: 1000, h: 560 }]) {
      const lay = townBoardLayout(board, big, { x: board.w / 2, y: board.h * 0.9 }, townExits(), sizes);
      const dots: PxBox[] = [
        ...lay.pins.map((s) => ({ x: s.x - px.pin, y: s.y - px.pin, w: 2 * px.pin, h: 2 * px.pin })),
        ...lay.exits.map((s) => ({ x: s.x - px.exit, y: s.y - px.exit, w: 2 * px.exit, h: 2 * px.exit })),
      ];
      expect(lay.labels.length).toBeGreaterThan(3);
      lay.labels.forEach((a, i) => {
        expect(inside(a, board), `${a.id} on ${board.w}`).toBe(true);
        expect(a.h).toBe(a.id === 'tavern' || a.id === 'hotel' ? 24 : 22);
        for (const d of dots) expect(boxesOverlap(a, d), `${a.id} over a dot`).toBe(false);
        lay.labels.slice(i + 1).forEach((b) => expect(boxesOverlap(a, b), `${a.id} x ${b.id}`).toBe(false));
      });
      for (const s of lay.pins) expect(s.x >= px.pinEdge && s.x <= board.w - px.pinEdge).toBe(true);
    }
  });

  it('TOWN MAP ZOOM: maxStalls caps the stall words (data order), never the key places; no option = the old layout', () => {
    expect(townBoardLayout(WIDE, measure, null, townExits(), {})).toEqual(townBoardLayout(WIDE, measure));
    const none = townBoardLayout(WIDE, measure, null, townExits(), { maxStalls: 0 });
    const ids = new Set(none.labels.map((l) => l.id));
    for (const s of STALLS) expect(ids.has(s.id), s.id).toBe(false);
    for (const id of ['tavern', 'hotel', 'fountain']) expect(ids.has(id), id).toBe(true);
    const three = townBoardLayout(WIDE, measure, null, townExits(), { maxStalls: 3 });
    const shown = STALLS.filter((s) => three.labels.some((l) => l.id === s.id)).map((s) => s.id);
    expect(shown).toEqual(STALLS.slice(0, 3).map((s) => s.id));
  });

  it('is deterministic', () => {
    expect(townBoardLayout(PHONE, measure, { x: 100, y: 100 })).toEqual(townBoardLayout(PHONE, measure, { x: 100, y: 100 }));
  });

  it('at the arrival (by the arch) the way out shows its word clear of the You pointer, on the phone too', () => {
    const a = squareArrival();
    for (const board of [PHONE, WIDE]) {
      const here = { x: (a.x / BUILD_CELL / SQUARE_W) * board.w, y: (a.y / BUILD_CELL / SQUARE_H) * board.h };
      const lay = townBoardLayout(board, measure, here);
      const you = { x: here.x - MAP_PX.here, y: lay.hereUnder ? here.y : here.y - MAP_PX.hereH, w: 2 * MAP_PX.here, h: MAP_PX.hereH };
      expect(lay.labels.map((l) => l.id)).toContain('exit:south');
      for (const l of lay.labels) expect(boxesOverlap(l, you), `${l.id} on ${board.w}`).toBe(false);
    }
  });

  it('the You pointer hangs under the avatar when a stall sign is just above it, else it stands over it', () => {
    const s = townSpots(WIDE).pins.find((p) => p.id === 'odd_shelf')!;
    expect(townBoardLayout(WIDE, measure, { x: s.x, y: s.y + 14 }).hereUnder).toBe(true);
    expect(townBoardLayout(WIDE, measure, { x: WIDE.w / 2, y: WIDE.h * 0.33 }).hereUnder).toBe(false);
    expect(townBoardLayout(WIDE, measure).hereUnder).toBe(false);
  });

  it('the wide board names every stall with its short word; the phone hides stalls first, never the big places', () => {
    const wide = townBoardLayout(WIDE, measure);
    const ids = new Set(wide.labels.map((l) => l.id));
    for (const s of STALLS) expect(ids.has(s.id), s.id).toBe(true);
    expect(wide.labels.find((l) => l.id === 'seed_barrow')!.text).toBe('Seed Barrow');
    const phone = townBoardLayout(PHONE, measure);
    const pid = new Set(phone.labels.map((l) => l.id));
    for (const id of ['tavern', 'hotel', 'fountain']) expect(pid.has(id), id).toBe(true);
    // TM6: where 'Your tavern' finds no room on a narrow phone the short word shows instead (never nothing).
    expect(['Your tavern', 'Tavern']).toContain(phone.labels.find((l) => l.id === 'tavern')!.text);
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
  });

  it('the shipped default follows the kill switch (on since 18 Dec, the small version)', () => {
    expect(CARNIVAL_ENABLED).toBe(true);
    expect(townExits()).toEqual(townExits(TOWN.exits, true));
    expect(townMap().exits).toEqual(townMap(true).exits);
    expect(townExitWalk(id)).not.toBeNull();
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

  it('carnival on: the board shows the word Carnival at the arrow', () => {
    const ex = townExits(TOWN.exits, true);
    const lay = townBoardLayout(WIDE_BOARD, measure, null, ex);
    expect(lay.labels.find((l) => l.id === `exit:${id}`)?.text).toBe('Carnival');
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

describe('BIG-ALL-6: the event stall pin (only while the festival stall stands on the square)', () => {
  const stall = SQUARE_FESTIVALS.find((f) => f.stall)?.stall ?? null;

  it('no event = the old pins; with the stall one more pin after the stalls, kind event, walking to the booth front', () => {
    expect(stall).not.toBeNull();
    const plain = townPins();
    expect(plain.some((p) => p.kind === 'event')).toBe(false);
    const pins = townPins(stall);
    expect(pins).toHaveLength(plain.length + 1);
    const ev = pins[STALLS.length]!;
    expect(ev).toMatchObject({ id: 'event:midwinter', kind: 'event', name: 'Midwinter stall', event: 'midwinter' });
    expect(ev.walkTo).toEqual(festivalStallFront(stall!));
    expect(townMap(false, false, stall).pins).toEqual(pins);
    // The booth's front is reachable from the arrival with the booth standing (it blocks its own cells only).
    const sc = withFestivalStall(squareScene(), SQUARE_FESTIVALS.find((f) => f.stall)!);
    expect(squarePath(sc, squareArrival(), ev.walkTo, squareGrid(sc))).not.toBeNull();
  });

  it('its word is laid out like the key places (before the stalls) and never overlaps a dot, a word or the edge (phone and wide)', () => {
    for (const board of [PHONE, WIDE, { w: 280, h: 210 }, { w: 420, h: 315 }]) {
      const lay = townBoardLayout(board, measure, { x: board.w / 2, y: board.h / 2 }, townExits(), {}, stall);
      expect(lay.pins).toHaveLength(townPins(stall).length);
      const dots: PxBox[] = [
        ...lay.pins.map((s) => ({ x: s.x - MAP_PX.pin, y: s.y - MAP_PX.pin, w: 2 * MAP_PX.pin, h: 2 * MAP_PX.pin })),
        ...lay.exits.map((s) => ({ x: s.x - MAP_PX.exit, y: s.y - MAP_PX.exit, w: 2 * MAP_PX.exit, h: 2 * MAP_PX.exit })),
      ];
      lay.labels.forEach((a, i) => {
        expect(inside(a, board), `${a.id} on ${board.w}`).toBe(true);
        for (const d of dots) expect(boxesOverlap(a, d), `${a.id} over a dot on ${board.w}`).toBe(false);
        lay.labels.slice(i + 1).forEach((b) => expect(boxesOverlap(a, b), `${a.id} x ${b.id} on ${board.w}`).toBe(false));
      });
    }
    // With the stall words capped, the event word still shows (it is a key place while the event runs).
    const capped = townBoardLayout(WIDE, measure, null, townExits(), { maxStalls: 0 }, stall);
    expect(capped.labels.some((l) => l.id === 'event:midwinter')).toBe(true);
  });
});
