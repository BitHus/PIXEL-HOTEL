// GUIDE NEVER STUCK (28 Dec, first half hour): what the player did before the guide asked counts, and every land step has a way back.
import { describe, expect, it } from 'vitest';
import { barrelStateEvents, gardenStateEvents } from './guideBrewWait.ts';
import { GUIDE_V2_NEW, canDoNow, guideV2Step, parseGuideV2, replayGuideV2, serializeGuideV2, skipWithRest, tickGuideV2, type GuideV2State } from './guideV2.ts';
import {
  LAND_AWAY_LINE, LAND_BEACH_LINE, LAND_DOOR_TARGET, LAND_PARK_LINE, SEED_STALL_TARGET, WORLDS_TARGET, isFrontDoorTarget, seedTrip, squarePointerAt, travelGuide,
} from './squareStart.ts';
import { stallSellsNow } from './squareShelf.ts';
import { stallFront } from './square.ts';

const run = (events: string[]): GuideV2State => events.reduce((s, e) => tickGuideV2(s, e).state, GUIDE_V2_NEW);
const START = ['walk', 'hearth_lit', 'guest_served'];
const LANDED = [...START, 'brew_started', 'view_turned', 'land_entered'];
const turnip = { seed: 'turnip_seed' };

describe('done before the guide asked', () => {
  it('a barrel that brews already (a reload right after the first brew) ticks the brew step', () => {
    const s = parseGuideV2(serializeGuideV2(run(START)), null);
    expect(barrelStateEvents(s, 1, false)).toEqual(['brew_started']);
    const t = tickGuideV2(s, 'brew_started');
    expect(t.gems).toBe(5); // the gift the lost moment owed
    expect(barrelStateEvents(t.state, 1, false)).toEqual([]);
    expect(tickGuideV2(t.state, 'brew_started').gems).toBe(0);
  });
  it('a replay with a full barrel goes on too, without a second gift', () => {
    const again = tickGuideV2(replayGuideV2(run([...START, 'brew_started'])), 'walk').state;
    expect(barrelStateEvents(again, 1, false)).toEqual(['brew_started']);
    expect(tickGuideV2(again, 'brew_started').gems).toBe(0);
  });
  it('turnips planted before the step opened tick it; a splice or another crop does not', () => {
    const s = run(LANDED);
    expect(canDoNow(s, 'plant_turnip')).toBe(true);
    expect(gardenStateEvents(s, [turnip], 0)).toEqual(['turnip_planted']);
    expect(gardenStateEvents(s, [], 0)).toEqual([]);
    expect(gardenStateEvents(s, [{ seed: 'potato_seed' }, { seed: 'turnip_seed', with: 'potato_seed' }], 0)).toEqual([]);
    expect(gardenStateEvents(run(START), [turnip], 0)).toEqual([]); // not its turn yet
    expect(gardenStateEvents(tickGuideV2(s, 'turnip_planted').state, [turnip], 0)).toEqual([]);
  });
  it('a replay lets the player plant again, unless there is nothing left to plant', () => {
    const again = LANDED.reduce((s, e) => tickGuideV2(s, e).state, replayGuideV2(run([...LANDED, 'turnip_planted'])));
    expect(gardenStateEvents(again, [turnip], 2)).toEqual([]);
    expect(gardenStateEvents(again, [turnip], 0)).toEqual(['turnip_planted']);
  });
});

describe('the way to the land from every place', () => {
  it('Skip garden at the door skips the whole garden lesson', () => {
    const s = run(LANDED.slice(0, -1));
    expect(skipWithRest(s, 'land_walk').skipped).toEqual(expect.arrayContaining(['land_walk', 'plant_turnip', 'punch', 'harvest_land']));
  });
  const away = { onSquare: false, inRealm: false, inTavern: false };
  const plant = guideV2Step('plant_turnip')!;
  it('a room without the garden door names the tavern first', () => {
    const g = travelGuide(plant, away, true);
    expect(g).toEqual({ target: WORLDS_TARGET, pin: 'tavern', line: LAND_AWAY_LINE });
    expect(squarePointerAt(g, null)).toBe('worlds');
    expect(squarePointerAt(g, 'travel')).toBe('pin');
    expect(travelGuide(plant, { ...away, inTavern: true }, true)?.target).toBe(LAND_DOOR_TARGET);
  });
  it('the cellar leaves it to its own stairs', () => {
    expect(travelGuide(plant, { ...away, inCellar: true }, true)).toBeNull();
  });
  it('the park and the beach each name their own gate', () => {
    expect(travelGuide(plant, { ...away, inPark: true }, true)?.line).toBe(LAND_PARK_LINE);
    expect(travelGuide(plant, { ...away, inBeach: true }, true)).toEqual({ target: WORLDS_TARGET, pin: 'tavern', line: LAND_BEACH_LINE });
    expect(LAND_BEACH_LINE.hint).not.toMatch(/east/);
  });
});

describe('no turnip seeds left', () => {
  const away = { onSquare: false, inRealm: false };
  it('leads to the Seed Barrow: Worlds, or the front door, then the stall', () => {
    const land = seedTrip('plant_turnip', false, { ...away, inRealm: true });
    expect(land).toMatchObject({ target: WORLDS_TARGET, pin: 'square' });
    expect(squarePointerAt(land, null)).toBe('worlds');
    expect(squarePointerAt(land, 'travel')).toBe('pin');
    const bar = seedTrip('plant_turnip', false, { ...away, inTavern: true });
    expect(bar && isFrontDoorTarget(bar.target)).toBe(true);
    expect(seedTrip('plant_turnip', false, { ...away, onSquare: true })).toMatchObject({ target: SEED_STALL_TARGET, pin: null });
    for (const here of [{ ...away, inRealm: true }, { ...away, inTavern: true }, { ...away, onSquare: true }]) expect(seedTrip('plant_turnip', false, here)?.line?.text).toMatch(/turnip seeds/);
  });
  it('only for the planting, and only without seeds', () => {
    expect(seedTrip('plant_turnip', true, { ...away, inRealm: true })).toBeNull();
    expect(seedTrip('punch', false, { ...away, inRealm: true })).toBeNull();
    expect(seedTrip(null, false, { ...away, inRealm: true })).toBeNull();
  });
  it('the stall is there and sells them every week', () => {
    expect(stallFront('seed_barrow')).not.toBeNull();
    for (let week = 0; week < 60; week++) expect(stallSellsNow('seed_barrow', 'seeds', 'turnip_seed', week)).toBe(true);
  });
});
