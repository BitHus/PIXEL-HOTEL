import { describe, expect, it } from 'vitest';
import type { PlaceCard } from '../../ui/travelPanel.ts';
import { pickLine, ROOMS_EMPTY, roomsView, shortLock, travelLabel, travelPins, travelRoads, type RoomRow } from './travelMap3d.ts';

const card = (place: PlaceCard['place'], locked: string | null = null, here = false): PlaceCard => ({ place, status: 's', locked, here });
const cards = [card('realm'), card('hotel'), card('shop', null, true), card('farm'), card('lakeside'), card('mine', 'Opens at level 3'), card('dungeon')];

it('names only the remaining mine gate, and leaves both destinations usable at level 3 after serving', () => {
  const next = { id: 'mine' as const, level: 3, renownLeft: 0 };
  const early = travelPins(cards, false, null, null, id => id !== 'mine', false, next);
  expect(early.find(p => p.id === 'mine')).toMatchObject({ staged: true, hint: 'Level 3' });
  const high = [card('mine'), card('dungeon')];
  const before = travelPins(high, false, null, null, () => false);
  expect(before.find(p => p.id === 'mine')?.hint).toBe('Serve more guests');
  const after = travelPins(high, false, null, null, id => id === 'mine' || id === 'crypt');
  expect(after.find(p => p.id === 'mine')).toMatchObject({ name: 'Mine tunnel', locked: null });
  expect(after.find(p => p.id === 'dungeon')).toMatchObject({ name: 'The crypt', locked: null });
});

describe('travelPins', () => {
  it('shows the required level on a locked pin without changing the tap explanation', () => {
    const mine = travelPins(cards, true).find(p => p.id === 'mine')!;
    expect(travelLabel(mine)).toBe('Mine tunnel · Lv 3');
    expect(mine.locked).toBe('Opens at level 3');
    expect(travelLabel({ ...mine, locked: 'Opens at level 12' })).toBe('Mine tunnel · Lv 12');
    expect(travelLabel({ ...mine, locked: null })).toBe('Mine tunnel');
    expect(travelLabel({ name: 'Grand Hotel', locked: 'Coming soon' })).toBe('Grand Hotel');
  });
  it('worlds mode: tavern, land, farm, hotel (soon), lake, mine, crypt', () => {
    const pins = travelPins(cards, false);
    expect(pins.map((p) => p.id).sort()).toEqual(['dungeon', 'farm', 'grand', 'lakeside', 'mine', 'realm', 'tavern']);
  });
  it('CS1: the castle square pin exists only while its flag is on, open, with its status and here', () => {
    expect(travelPins(cards, false).some((p) => p.id === 'square')).toBe(false);
    const sq = travelPins(cards, false, null, { status: 'Market stalls', here: false }).find((p) => p.id === 'square');
    expect(sq).toMatchObject({ locked: null, place: null, status: 'Market stalls', here: false });
    expect(travelPins(cards, true, null, { status: 's', here: true }).find((p) => p.id === 'square')?.here).toBe(true);
  });
  it('STAGED DISCOVERY + BIG-ALL-8: a place not open yet stays on the map as a cloud with a short hint; it opens nothing', () => {
    const none = travelPins(cards, false, null, { status: 's', here: false }, () => false);
    expect(none.filter((p) => !p.staged).map((p) => p.id).sort()).toEqual(['grand', 'square', 'tavern']);
    const crypt = none.find((p) => p.id === 'dungeon')!;
    expect(crypt).toMatchObject({ staged: true, here: false, hint: 'Serve more guests' });
    expect(crypt.locked).toMatch(/Serve more guests/);
    const mine = none.find((p) => p.id === 'mine')!;
    expect(mine.hint).toBe('Serve guests, Lv 3');
    expect(mine.locked).toMatch(/level 3/);
    const lake = travelPins(cards, false, null, null, (id) => id === 'lake');
    expect(lake.find((p) => p.id === 'lakeside')?.staged).toBeUndefined();
    expect(lake.find((p) => p.id === 'dungeon')?.staged).toBe(true);
    const land = travelPins(cards, false, null, null, (id) => id === 'land');
    expect(land.filter((p) => !p.staged).map((p) => p.id)).toEqual(expect.arrayContaining(['realm', 'farm']));
  });
  it('a level lock gets a short hint under its cloud; an open place none', () => {
    expect(shortLock('Opens at level 3')).toBe('Level 3');
    expect(shortLock('Not in 3D yet')).toBe('Not in 3D yet');
    const pins = travelPins(cards, false);
    expect(pins.find((p) => p.id === 'mine')?.hint).toBe('Level 3');
    expect(pins.find((p) => p.id === 'dungeon')?.hint).toBeUndefined();
  });
  it('the pick card: Go there only for an open place that is not here', () => {
    expect(pickLine({ here: false, locked: null, status: 'Fight' })).toEqual({ line: 'Fight', go: true });
    expect(pickLine({ here: true, locked: null, status: 'Fight' })).toEqual({ line: 'You are here.', go: false });
    expect(pickLine({ here: false, locked: 'Opens at level 3', status: 'Fight' })).toEqual({ line: 'Opens at level 3', go: false });
  });
  it('one world keeps Your land as the shared destination for farms and building', () => {
    const ids = travelPins(cards, true).map((p) => p.id);
    expect(ids).toContain('realm');
    expect(travelPins(cards, true, null, null, () => false).find(p => p.id === 'realm')?.staged).toBe(true);
    expect(ids).not.toContain('farm');
    expect(ids).toContain('tavern');
  });
  it('the Grand Hotel is Coming soon and opens nothing; level locks and here carry through', () => {
    const pins = travelPins(cards, false);
    const grand = pins.find((p) => p.id === 'grand');
    expect(grand?.locked).toBe('Coming soon');
    expect(grand?.place).toBeNull();
    expect(pins.find((p) => p.id === 'mine')?.locked).toBe('Opens at level 3');
    expect(pins.find((p) => p.id === 'tavern')?.here).toBe(true);
  });
  it('H2: with the hotel wired the Grand Hotel pin is open, shows its status line and says here while inside', () => {
    const grand = travelPins(cards, false, { status: 'Lobby, lift and your door', here: false }).find((p) => p.id === 'grand');
    expect(grand).toMatchObject({ locked: null, status: 'Lobby, lift and your door', here: false });
    expect(travelPins(cards, true, { status: 's', here: true }).find((p) => p.id === 'grand')?.here).toBe(true);
  });
  it('a card the host did not make gives no pin', () => {
    expect(travelPins([card('shop')], false).map((p) => p.id)).toEqual(['grand', 'tavern']);
  });
  it('pins stay inside the board with room for their labels', () => {
    for (const p of travelPins(cards, false)) {
      expect(p.x).toBeGreaterThanOrEqual(18);
      expect(p.x).toBeLessThanOrEqual(82);
      expect(p.y).toBeGreaterThanOrEqual(8);
      expect(p.y).toBeLessThanOrEqual(92);
    }
  });
});

describe('pins never overlap (NO CLUTTER)', () => {
  const square = { status: 'Market stalls', here: false };
  it('every two pins keep 12 % across or 15 % down apart (a 44 px button each on a 360 px phone map)', () => {
    for (const oneWorld of [true, false]) for (const park of [true, false]) {
      const pins = travelPins(cards, oneWorld, { status: 'Open', here: false }, square, () => true, park);
      for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) {
        const a = pins[i]!, b = pins[j]!;
        expect(Math.abs(a.x - b.x) >= 12 || Math.abs(a.y - b.y) >= 15, `${a.id} x ${b.id}`).toBe(true);
      }
    }
  });
});

describe('travelRoads', () => {
  const square = { status: 'Market stalls', here: false };
  it('connects Town park to the west road of Castle Square and leaves the old lake alone', () => {
    const roads = travelRoads(travelPins(cards, true, null, square, () => true, true), true);
    expect(roads).toContain('M50 18 L24 28');
    expect(roads).toContain('M50 42 L50 18');
    expect(roads).not.toContain('M50 42 L22 72');
    expect(roads).toContain('M50 42 L20 58');
    expect(roads).not.toContain('M22 36 L22 12');
  });
  it('retains the lakeside and land routes in legacy mode without a square', () => {
    const roads = travelRoads(travelPins(cards, false), false);
    expect(roads).toContain('M50 42 L22 72');
    expect(roads).toContain('M50 42 L22 36');
    expect(roads).toContain('M22 36 L22 12');
    expect(roads).not.toContain('M50 42 L50 18');
  });
  it('draws roads only to discovered pins and follows their actual positions', () => {
    const pins = travelPins(cards, false, null, square, () => false, true);
    const moved = pins.map((pin) => pin.id === 'grand' ? { ...pin, x: 80, y: 10 } : pin);
    expect(travelRoads(moved, true).sort()).toEqual(['M50 42 L50 18', 'M50 42 L80 10']);
  });
});

describe('roomsView', () => {
  const rows: RoomRow[] = [
    { id: 'a', name: 'Old Oak', stars: 2, townsfolk: true, ageDays: 30 },
    { id: 'b', name: 'Hearth Hall', stars: 5, townsfolk: true, ageDays: 3 },
  ];
  it('empty offline list gives the empty state', () => {
    expect(roomsView([], 'popular', '')).toEqual({ rows: [], empty: ROOMS_EMPTY });
  });
  it('sorts by stars and by newest, searches by name', () => {
    expect(roomsView(rows, 'popular', '').rows[0]?.id).toBe('b');
    expect(roomsView(rows, 'new', '').rows[0]?.id).toBe('b');
    expect(roomsView(rows, 'new', ' oak ').rows.map((r) => r.id)).toEqual(['a']);
    expect(roomsView(rows, 'new', 'zzz').empty).toContain('zzz');
  });
});
