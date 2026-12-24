import { describe, expect, it } from 'vitest';
import type { PlaceCard } from '../../ui/travelPanel.ts';
import { pickLine, ROOMS_EMPTY, roomsView, travelPins, travelRoads, worldScale, type RoomRow } from './travelMap3d.ts';

const card = (place: PlaceCard['place'], locked: string | null = null, here = false): PlaceCard => ({ place, status: 's', locked, here });
const LEVEL_LOCK = 'Level 1 of 3. Serve guests to level up.';
const cards = [card('realm'), card('hotel'), card('shop', null, true), card('farm'), card('lakeside'), card('mine', LEVEL_LOCK), card('dungeon')];

it('names only the remaining mine gate, and leaves both destinations usable at level 3 after serving', () => {
  const early = travelPins(cards, false, null, null, id => id !== 'mine', { renown: 60, level: 2 });
  expect(early.find(p => p.id === 'mine')).toMatchObject({ staged: true, locked: expect.stringMatching(/^Level 2 of 3/) });
  const high = [card('mine'), card('dungeon')];
  const before = travelPins(high, false, null, null, () => false, { renown: 10, level: 3 });
  expect(before.find(p => p.id === 'mine')?.locked).toMatch(/^10 of 40 renown/);
  const after = travelPins(high, false, null, null, id => id === 'mine' || id === 'crypt');
  expect(after.find(p => p.id === 'mine')).toMatchObject({ name: 'Mine tunnel', locked: null });
  expect(after.find(p => p.id === 'dungeon')).toMatchObject({ name: 'The crypt', locked: null });
});

describe('travelPins', () => {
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
  it('STAGED DISCOVERY + BIG-ALL-8: a place not open yet stays on the map dimmed with its lock; it opens nothing', () => {
    const none = travelPins(cards, false, null, { status: 's', here: false }, () => false);
    expect(none.filter((p) => !p.staged).map((p) => p.id).sort()).toEqual(['grand', 'square', 'tavern']);
    const crypt = none.find((p) => p.id === 'dungeon')!;
    expect(crypt).toMatchObject({ staged: true, here: false });
    expect(crypt.locked).toMatch(/^0 of 30 renown\. Serve guests/);
    const mine = none.find((p) => p.id === 'mine')!;
    expect(mine.locked).toMatch(/level 1 of 3/);
    const lake = travelPins(cards, false, null, null, (id) => id === 'lake');
    expect(lake.find((p) => p.id === 'lakeside')?.staged).toBeUndefined();
    expect(lake.find((p) => p.id === 'dungeon')?.staged).toBe(true);
    const land = travelPins(cards, false, null, null, (id) => id === 'land');
    expect(land.filter((p) => !p.staged).map((p) => p.id)).toEqual(expect.arrayContaining(['realm', 'farm']));
  });
  it('THE PARK: the town park and the woodland are one spot; the wood keeps its own lock and its own here', () => {
    const both = [...cards, card('woods')];
    const pins = travelPins(both, true);
    expect(pins.filter((p) => p.name === 'Park')).toHaveLength(1);
    expect(pins.some((p) => /wood/i.test(p.name))).toBe(false);
    expect(pins.find((p) => p.id === 'lakeside')).toMatchObject({ place: 'lakeside', locked: null, here: false, woods: { locked: null, here: false } });
    const early = travelPins(both, true, null, null, (id) => id !== 'woods').find((p) => p.id === 'lakeside')!;
    expect(early.locked).toBeNull();
    expect(early.woods?.locked).toMatch(/^0 of 200 renown/);
    const inWood = travelPins([card('lakeside'), card('woods', null, true)], true).find((p) => p.id === 'lakeside')!;
    expect([inWood.here, inWood.woods?.here]).toEqual([false, true]); // Go there still leads to the park
    expect(travelPins(cards, true).find((p) => p.id === 'lakeside')?.woods).toBeUndefined();
  });
  it('South Beach and the carnival show only beside the square, marked as reached through the town', () => {
    const ways = { beach: { here: false }, carnival: { here: true } };
    const sq = { status: '', here: false };
    const pins = travelPins(cards, true, null, sq, () => true, undefined, ways);
    expect(pins.find((p) => p.id === 'beach')).toMatchObject({ place: null, viaTown: true, locked: null });
    expect(pins.find((p) => p.id === 'carnival')).toMatchObject({ viaTown: true, here: true });
    expect(travelPins(cards, true, null, null, () => true, undefined, ways).some((p) => p.viaTown)).toBe(false);
    expect(travelPins(cards, true, null, sq, () => false, undefined, ways).find((p) => p.id === 'carnival')).toMatchObject({ staged: true, here: false });
  });
  it('the pick card: Go there only for an open place that is not here', () => {
    expect(pickLine({ here: false, locked: null, status: 'Fight' })).toEqual({ line: 'Fight', go: true });
    expect(pickLine({ here: true, locked: null, status: 'Fight' })).toEqual({ line: 'You are here.', go: false });
    expect(pickLine({ here: false, locked: LEVEL_LOCK, status: 'Fight' })).toEqual({ line: 'Fight', go: false }); // the lock has its own line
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
    expect(pins.find((p) => p.id === 'mine')?.locked).toBe(LEVEL_LOCK);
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
});

describe('the painted board (24 Dec)', () => {
  const sq = { status: 'Market stalls', here: false };
  const all = travelPins([...cards, card('woods')], false, { status: 'Open', here: false }, sq, () => true, undefined, { beach: { here: false }, carnival: { here: false } });
  const boards = [{ w: 308, h: 456, wide: false }, { w: 268, h: 440, wide: false }, { w: 716, h: 471, wide: true }, { w: 600, h: 440, wide: true }];
  it('every picture is whole on the board and no two pictures touch, phone and wide', () => {
    expect(all).toHaveLength(10);
    for (const b of boards) {
      const k = worldScale(b.w, b.h);
      const at = all.map((p) => ({ id: p.id, x: ((b.wide ? p.wx : p.x) / 100) * b.w, y: ((b.wide ? p.wy : p.y) / 100) * b.h }));
      for (const [i, p] of at.entries()) {
        expect(p.x - 20 * k, `${p.id} left on ${b.w}`).toBeGreaterThanOrEqual(0);
        expect(p.x + 20 * k, `${p.id} right on ${b.w}`).toBeLessThanOrEqual(b.w);
        expect(p.y - 15 * k, `${p.id} top on ${b.w}`).toBeGreaterThanOrEqual(0);
        expect(p.y + 15 * k + 20, `${p.id} word on ${b.w}`).toBeLessThanOrEqual(b.h);
        for (const q of at.slice(i + 1)) expect(Math.abs(p.x - q.x) >= 44 * k || Math.abs(p.y - q.y) >= 30 * k + 20, `${p.id} x ${q.id} on ${b.w}`).toBe(true);
      }
    }
  });
  it('a side road to every open place, none to a place that is not open yet', () => {
    const ends = (pins: typeof all): string[] => travelRoads(pins, false).slice(1).map((r) => r.at(-1)!.join(' '));
    expect(ends(all)).toHaveLength(10);
    const early = travelPins(cards, true, null, sq, () => false);
    expect(ends(early).sort()).toEqual(early.filter((p) => !p.staged).map((p) => `${p.x} ${p.y + 3}`).sort());
    expect(travelRoads(all, true).flat().every(([x, y]) => x >= -5 && x <= 105 && y >= 0 && y <= 100)).toBe(true);
  });
  it('whole px per art px: 2 on a phone, 3 on a roomy wide board', () => {
    expect([worldScale(308, 456), worldScale(716, 471), worldScale(716, 330)]).toEqual([2, 3, 2]);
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
