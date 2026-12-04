// LW13 BOOK OF THE LAND: the Land tab's entries, what counts, the sightings list of the device, the milestones.
import { describe, expect, it } from 'vitest';
import {
  LAND_CRITTERS,
  LAND_GROUPS,
  LAND_REWARDS,
  LAND_REWARDS_PAY,
  LAND_REWARDS_PROPOSED,
  LAND_REWARD_STEPS_OK,
  LAND_TAB_INFO,
  LAND_TAB_OLD_LAND,
  LAND_WEATHER,
  addSightings,
  bookLandOn,
  critterSightingKey,
  isSightingKey,
  landEntries,
  landEntryFound,
  landFacts,
  landFoundFirst,
  landGroupProgress,
  landProgress,
  landRewards,
  landSightingsProgress,
  parseSightings,
  weatherSightingKey,
  type LandFacts,
} from './bookLand.ts';
import { BOOK_REWARDS, BOOK_TABS, bookTotal } from './book.ts';
import { BOOK_REWARD_STEPS, LAND_WEATHER_SEEN_MIN } from './config.ts';
import { createNewPlayer } from './newPlayer.ts';
import { FIND_KINDS, findSeenKey } from './realm/dailyFinds.ts';
import { LANDMARKS } from './realm/landmarks.ts';
import { LANTERN_HUNT_COUNT } from './realm/lanternHunt.ts';
import { lifeFlagsOf } from './realm/lifeFlags.ts';
import { addSeen } from './seen.ts';
import { pointsEarned } from './skills.ts';

const none: LandFacts = { landmarks: {}, lanterns: [], seen: {}, sightings: {} };
const COUNTED = LANDMARKS.length + LANTERN_HUNT_COUNT + FIND_KINDS.length;

describe('the Land tab entries', () => {
  it('lists every landmark, the lanterns, the find kinds, the critters and the weather, each key once', () => {
    const es = landEntries();
    expect(es.filter((e) => e.group === 'landmark').map((e) => e.id)).toEqual(LANDMARKS.map((l) => l.id));
    expect(es.filter((e) => e.group === 'lantern')).toHaveLength(LANTERN_HUNT_COUNT);
    expect(es.filter((e) => e.group === 'find').map((e) => e.id)).toEqual(FIND_KINDS.map((k) => k.id));
    expect(es.filter((e) => e.group === 'critter').map((e) => e.id)).toEqual(LAND_CRITTERS.map((c) => c.id));
    expect(es.filter((e) => e.group === 'weather').map((e) => e.id).sort()).toEqual(['clear', 'drizzle', 'rain', 'snow']);
    expect(LAND_WEATHER).toHaveLength(4);
    expect(new Set(es.map((e) => e.key)).size).toBe(es.length);
    expect(new Set(es.map((e) => e.group))).toEqual(new Set(LAND_GROUPS));
    for (const e of es) {
      expect(e.name.length, e.key).toBeGreaterThan(2);
      expect(e.line.length, e.key).toBeGreaterThan(5);
      expect(e.hint.length, e.key).toBeGreaterThan(5);
    }
  });
  it('only save-backed groups count; critters and weather are sightings', () => {
    for (const e of landEntries()) expect(e.counted, e.key).toBe(e.group === 'landmark' || e.group === 'lantern' || e.group === 'find');
    expect(landProgress(none)).toEqual({ found: 0, total: COUNTED });
    expect(landSightingsProgress(none)).toEqual({ found: 0, total: LAND_CRITTERS.length + LAND_WEATHER.length });
  });
  it('the tab is not a Book tab: the whole-book percent, its rewards data and the skill points do not know it', () => {
    expect(BOOK_TABS as readonly string[]).not.toContain('land');
    expect(Object.keys(BOOK_REWARDS)).not.toContain('land');
    const s = createNewPlayer(undefined, 0);
    const before = bookTotal(s.player.seen);
    const seen = addSeen(s.player.seen, findSeenKey('glint'), 1, 5);
    expect(bookTotal(seen)).toEqual(before);
    expect(pointsEarned(1, s.player.bookRewards.length)).toBe(pointsEarned(1, 0));
  });
});

describe('an entry flips on its first fact', () => {
  it('a landmark by RealmState.landmarks, with its time', () => {
    const e = landEntries().find((x) => x.key === 'landmark:old_well')!;
    expect(landEntryFound(e, none).found).toBe(false);
    expect(landEntryFound(e, { ...none, landmarks: { old_well: 77 } })).toEqual({ found: true, at: 77, count: 0 });
  });
  it('a lantern by its index in RealmState.lanternHunt', () => {
    const e = landEntries().find((x) => x.key === 'lantern:3')!;
    expect(landEntryFound(e, { ...none, lanterns: [0, 1] }).found).toBe(false);
    expect(landEntryFound(e, { ...none, lanterns: [3] }).found).toBe(true);
  });
  it('a find kind by Player.seen, with the dug-up count', () => {
    const e = landEntries().find((x) => x.key === 'find:crate')!;
    expect(landEntryFound(e, none).found).toBe(false);
    const seen = addSeen(addSeen({}, findSeenKey('crate'), 1, 10), findSeenKey('crate'), 1, 20);
    expect(landEntryFound(e, { ...none, seen })).toEqual({ found: true, at: 10, count: 2 });
  });
  it('a sighting by the device list only; a sighting never moves the counted share', () => {
    const e = landEntries().find((x) => x.key === 'critter:frog')!;
    const f = { ...none, sightings: { 'critter:frog': 9, 'weather:rain': 12 } };
    expect(landEntryFound(e, f)).toEqual({ found: true, at: 9, count: 0 });
    expect(landProgress(f)).toEqual({ found: 0, total: COUNTED });
    expect(landSightingsProgress(f).found).toBe(2);
    expect(landRewards(f).every((r) => r.state === 'locked')).toBe(true);
  });
  it('landFacts reads the save (missing fields = nothing found) and cleans the lantern list', () => {
    const s = createNewPlayer(undefined, 0);
    expect(landProgress(landFacts(s)).found).toBe(0);
    const t = { ...s, realm: { ...s.realm, landmarks: { old_well: 5, hollow_oak: 6 }, lanternHunt: [2, 2, 9, -1] } };
    const f = landFacts(t, { 'weather:clear': 1 });
    expect(f.island).toBe(t.realm.gen === 2);
    expect(landFacts({ ...t, realm: { ...t.realm, gen: 1 } }).island).toBe(false);
    expect(f.lanterns).toEqual([2]);
    expect(landGroupProgress(f, 'landmark')).toEqual({ found: 2, total: LANDMARKS.length });
    expect(landGroupProgress(f, 'lantern')).toEqual({ found: 1, total: LANTERN_HUNT_COUNT });
    expect(landGroupProgress(f, 'weather').found).toBe(1);
    expect(landProgress(f).found).toBe(3);
  });
  it('found first inside each group, the groups stay in order', () => {
    const f = { ...none, landmarks: { hollow_oak: 1 }, lanterns: [4], sightings: { 'weather:snow': 3 } };
    const order = landFoundFirst(landEntries(), f);
    expect(order).toHaveLength(landEntries().length);
    expect(order[0]!.key).toBe('landmark:hollow_oak');
    expect(order.map((e) => e.group).filter((g, i, a) => a[i - 1] !== g)).toEqual([...LAND_GROUPS]);
    expect(order.find((e) => e.group === 'lantern')!.key).toBe('lantern:4');
    expect(order.find((e) => e.group === 'weather')!.key).toBe('weather:snow');
  });
});

describe('sightings (device only)', () => {
  it('weather: clear at once, wet or snow only when strong enough', () => {
    expect(weatherSightingKey('clear', 0)).toBe('weather:clear');
    expect(weatherSightingKey('rain', LAND_WEATHER_SEEN_MIN - 0.01)).toBeNull();
    expect(weatherSightingKey('rain', LAND_WEATHER_SEEN_MIN)).toBe('weather:rain');
    expect(weatherSightingKey('snow', 1)).toBe('weather:snow');
    for (const w of ['clear', 'drizzle', 'rain', 'snow'] as const) expect(isSightingKey(weatherSightingKey(w, 1)!)).toBe(true);
    for (const c of LAND_CRITTERS) expect(isSightingKey(critterSightingKey(c.id))).toBe(true);
  });
  it('adding keeps the first time, ignores unknown and counted keys, and returns the same object when nothing is new', () => {
    const a = addSightings({}, ['critter:frog', null, 'landmark:old_well', 'critter:dragon'], 100);
    expect(a).toEqual({ 'critter:frog': 100 });
    expect(addSightings(a, ['critter:frog'], 200)).toBe(a);
    expect(addSightings(a, ['weather:rain'], 200)).toEqual({ 'critter:frog': 100, 'weather:rain': 200 });
  });
  it('parsing drops junk', () => {
    expect(parseSightings(null)).toEqual({});
    expect(parseSightings('{oops')).toEqual({});
    expect(parseSightings('[1,2]')).toEqual({});
    expect(parseSightings('{"critter:frog":5,"landmark:old_well":5,"weather:rain":"x","weather:snow":-1,"nope":1}')).toEqual({ 'critter:frog': 5 });
    const full = addSightings({}, landEntries().filter((e) => !e.counted).map((e) => e.key), 7);
    expect(parseSightings(JSON.stringify(full))).toEqual(full);
  });
});

describe('the milestones (reward 0 until the owner sets the numbers)', () => {
  it('the steps are the usual Book steps and pay nothing: no gems, no hat', () => {
    expect(LAND_REWARDS.map((r) => r.percent)).toEqual([...BOOK_REWARD_STEPS]);
    expect(LAND_REWARD_STEPS_OK).toBe(true);
    expect(LAND_REWARDS.every((r) => r.gems === 0 && r.hat === null)).toBe(true);
    expect(LAND_REWARDS_PAY).toBe(false);
  });
  it('the proposal for the owner follows the pattern of the cheapest Book tab (never above it)', () => {
    expect(LAND_REWARDS_PROPOSED.map((r) => r.percent)).toEqual([...BOOK_REWARD_STEPS]);
    LAND_REWARDS_PROPOSED.forEach((r, i) => expect(r.gems).toBeLessThanOrEqual(BOOK_REWARDS.enemies[i]!.gems));
  });
  it('a step is reached at its share of the counted entries', () => {
    const lm = Object.fromEntries(LANDMARKS.map((l, i) => [l.id, i + 1]));
    const st = (f: LandFacts): string[] => landRewards(f).map((r) => r.state);
    expect(st(none)).toEqual(['locked', 'locked', 'locked', 'locked']);
    expect(st({ ...none, landmarks: { old_well: 1, hollow_oak: 2, path_pride: 3 } })).toEqual(['locked', 'locked', 'locked', 'locked']); // 3 of 15
    expect(st({ ...none, landmarks: { old_well: 1, hollow_oak: 2, path_pride: 3 }, lanterns: [0] })).toEqual(['reached', 'locked', 'locked', 'locked']); // 4 of 15
    expect(st({ ...none, landmarks: lm, lanterns: [0] })).toEqual(['reached', 'reached', 'locked', 'locked']); // 8 of 15
    let seen = {};
    for (const k of FIND_KINDS) seen = addSeen(seen, findSeenKey(k.id), 1, 1);
    expect(st({ ...none, landmarks: lm, lanterns: [0, 1, 2, 3, 4], seen })).toEqual(['reached', 'reached', 'reached', 'reached']);
  });
});

describe('the flag and the words', () => {
  it('the tab shows only with the realm life flag', () => {
    expect(bookLandOn(lifeFlagsOf('1'))).toBe(true);
    expect(bookLandOn(lifeFlagsOf('0'))).toBe(false);
    expect(bookLandOn({ life: false })).toBe(false);
  });
  it('lines are calm: no exclamation mark, no pressure words, tavern never inn', () => {
    const texts = [LAND_TAB_INFO, LAND_TAB_OLD_LAND, ...landEntries().flatMap((e) => [e.name, e.line, e.hint])];
    for (const t of texts) {
      expect(t, t).not.toMatch(/!|hurry|only today|limited|\binn\b/i);
      expect(t.length, t).toBeLessThanOrEqual(90);
    }
  });
});
