import { LAND_GROUPS, landEntries, type LandFacts, RARE_CRITTER_KINDS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { CRITTER_KINDS } from '../three/realm/critterPlan.ts';
import { landCardFacts, landCardStatus, landFoundLine, landSightingsLine } from './bookLandText.ts';

const DEC3 = Date.UTC(2026, 11, 3, 12);
const none: LandFacts = { landmarks: {}, lanterns: [], seen: {}, sightings: {} };
const of = (key: string) => landEntries().find((e) => e.key === key)!;

describe('landCardStatus (ONE short line per card)', () => {
  it('grey cards say what is missing, by kind', () => {
    expect(landCardStatus(of('landmark:old_well'), none)).toBe('Not found yet');
    expect(landCardStatus(of('critter:frog'), none)).toBe('Not seen yet');
  });
  it('found cards: Found, Seen, or the dug-up count', () => {
    expect(landCardStatus(of('landmark:old_well'), { ...none, landmarks: { old_well: DEC3 } })).toBe('Found');
    expect(landCardStatus(of('lantern:0'), { ...none, lanterns: [0] })).toBe('Found');
    expect(landCardStatus(of('find:glint'), { ...none, seen: { 'find:glint': { count: 3, firstSeenAt: DEC3 } } })).toBe('Dug up 3');
    expect(landCardStatus(of('weather:rain'), { ...none, sightings: { 'weather:rain': DEC3 } })).toBe('Seen');
  });
  it('every status stays short (no wrap on a 3-column phone card)', () => {
    const all: LandFacts = { landmarks: { old_well: 1 }, lanterns: [0], seen: { 'find:glint': { count: 9999, firstSeenAt: 1 } }, sightings: { 'critter:frog': 1 } };
    for (const e of landEntries()) for (const f of [none, all]) expect(landCardStatus(e, f).length).toBeLessThanOrEqual(13);
  });
});

describe('landCardFacts (the detail sheet)', () => {
  it('a grey card tells how, never the name line', () => {
    const facts = landCardFacts(of('landmark:ruined_mill'), none);
    expect(facts.map((x) => x.label)).toEqual(['Kind', 'Found', 'How']);
    expect(facts.map((x) => x.value).join(' ')).not.toMatch(/mill|orchard/i);
    expect(landCardFacts(of('critter:crab'), none).map((x) => x.label)).toEqual(['Kind', 'Seen', 'How']);
  });
  it('a found landmark: kind, date, note', () => {
    const facts = landCardFacts(of('landmark:old_well'), { ...none, landmarks: { old_well: DEC3 } });
    expect(facts.map((x) => x.label)).toEqual(['Kind', 'First found', 'Note']);
    expect(facts[1]!.value).toBe('3 Dec 2026');
  });
  it('a lantern has no date in the save; a find kind has its count; a sighting says it does not count', () => {
    expect(landCardFacts(of('lantern:2'), { ...none, lanterns: [2] }).map((x) => x.label)).toEqual(['Kind', 'Note']);
    expect(landCardFacts(of('find:nest'), { ...none, seen: { 'find:nest': { count: 2, firstSeenAt: DEC3 } } }).map((x) => x.label)).toEqual(['Kind', 'Dug up', 'First found', 'Note']);
    const s = landCardFacts(of('critter:rabbit'), { ...none, sightings: { 'critter:rabbit': DEC3 } });
    expect(s.map((x) => x.label)).toEqual(['Kind', 'First seen', 'Note', 'Sighting']);
    expect(s[3]!.value).toMatch(/does not count/i);
  });
  it('the head lines', () => {
    expect(landFoundLine(3, 15)).toBe('3 / 15 found');
    expect(landSightingsLine(2, 8)).toBe('Sightings: 2 / 8');
  });
});

describe('the Land tab knows every critter the land draws', () => {
  it('critter ids in bookLand.json = critterPlan CRITTER_KINDS + the WA3 rare kinds (rare rows flagged)', () => {
    expect(landEntries().filter((e) => e.group === 'critter').map((e) => e.id).sort()).toEqual([...CRITTER_KINDS, ...RARE_CRITTER_KINDS].sort());
    expect(landEntries().filter((e) => e.rare).map((e) => e.id).sort()).toEqual([...RARE_CRITTER_KINDS].sort());
    expect(LAND_GROUPS).toContain('critter');
  });
});
