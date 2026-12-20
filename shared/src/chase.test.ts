// RB10 CHASE ONE THING (chase.ts): the parts of a chased thing against the bag and the one calm line when a part comes in.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chaseDone, chaseLine, chaseName, chaseParts, chasePartLine, chaseStatus, isChaseable } from './chase.ts';
import { CHASE_LINE_GAP_MS } from './config.ts';
import { JEWEL_IDS, jewelRecipe, settingRecipe } from './jewels.ts';

describe('RB10 what may be chased', () => {
  it('anything a recipe makes: every jewel, the Sevenfold, its settings, the plinth; not a found-only thing', () => {
    for (const id of [...JEWEL_IDS, 'sevenfold', 'sunward_setting', 'moonward_setting', 'jewel_plinth']) expect(isChaseable(id)).toBe(true);
    for (const id of ['crystal', 'hearthstar', 'wood', 'nope']) expect(isChaseable(id)).toBe(false);
    expect(chaseParts('crystal', {})).toBeNull();
  });
});

describe('RB10 chase parts (have / need)', () => {
  it('a jewel lists its recipe inputs, capped at the need', () => {
    const inputs = jewelRecipe('cinderheart').inputs as Record<string, number>;
    const [first] = Object.keys(inputs);
    const parts = chaseParts('cinderheart', { [first!]: 999 })!;
    expect(parts.map((p) => p.id)).toEqual(Object.keys(inputs));
    expect(parts[0]).toEqual({ id: first, have: inputs[first!], need: inputs[first!] });
    for (const p of parts.slice(1)) expect(p.have).toBe(0);
  });

  it('the Sevenfold: a missing setting opens up into what it takes; the Hearthstar part takes a Moonwell too', () => {
    const parts = chaseParts('sevenfold', { moonwell: 1, crystal: 14 })!;
    const ids = parts.map((p) => p.id);
    expect(ids).not.toContain('sunward_setting');
    for (const k of Object.keys(settingRecipe('sunward_setting').inputs)) expect(ids).toContain(k);
    for (const k of Object.keys(settingRecipe('moonward_setting').inputs)) expect(ids).toContain(k);
    expect(parts.find((p) => p.id === 'hearthstar')).toEqual({ id: 'hearthstar', have: 1, need: 1, or: 'moonwell' });
    expect(parts.find((p) => p.id === 'crystal')).toMatchObject({ have: 14, need: 40 });
    expect(chasePartLine(parts.find((p) => p.id === 'hearthstar')!)).toBe('Hearthstar block or Moonwell block 1 / 1');
  });

  it('a held setting stays one part (its jewels are not asked again)', () => {
    const parts = chaseParts('sevenfold', { sunward_setting: 1 })!;
    expect(parts.find((p) => p.id === 'sunward_setting')).toEqual({ id: 'sunward_setting', have: 1, need: 1 });
    expect(parts.map((p) => p.id)).not.toContain('cinderheart');
    expect(parts.map((p) => p.id)).toContain('tarnwater');
  });

  it('status and done', () => {
    const parts = chaseParts('jewel_plinth', { marble: 4, gold_nugget: 1 })!;
    expect(chaseStatus(parts)).toBe('Chasing: 1 of 3 parts in');
    expect(chaseDone(parts)).toBe(false);
    const all = chaseParts('jewel_plinth', { marble: 4, gold_nugget: 2, crystal: 1 })!;
    expect(chaseDone(all)).toBe(true);
    expect(chaseStatus(all)).toBe('Chasing: all parts in');
    expect(chaseName('jewel_plinth')).toBe('Jewel Plinth');
  });

  it('property: have is never above need or below 0, whatever the bag', () => {
    fc.assert(
      fc.property(fc.constantFrom(...JEWEL_IDS, 'sevenfold', 'jewel_plinth'), fc.dictionary(fc.constantFrom('crystal', 'diamond', 'gold_nugget', 'marble', 'moonwell', 'hearthstar', 'cinderheart', 'sunward_setting'), fc.integer({ min: -5, max: 500 })), (id, bag) => {
        for (const p of chaseParts(id, bag)!) {
          expect(p.have).toBeGreaterThanOrEqual(0);
          expect(p.have).toBeLessThanOrEqual(p.need);
          expect(p.need).toBeGreaterThan(0);
        }
      }),
    );
  });
});

describe('RB10 the chase line (one calm line, at most once a minute)', () => {
  const at = (crystal: number, marble = 0, gold = 0) => chaseParts('jewel_plinth', { crystal, marble, gold_nugget: gold })!;

  it('the first look only remembers; a gain is said with the newest count', () => {
    const a = chaseLine(null, 'jewel_plinth', at(0, 1), 1000);
    expect(a.line).toBeNull();
    const b = chaseLine(a.memo, 'jewel_plinth', at(0, 2), 2000);
    expect(b.line).toBe('Marble 2 of 4');
  });

  it('a second gain inside the gap waits (waitMs) and is said later at its newest count; no line without a gain', () => {
    const a = chaseLine(null, 'jewel_plinth', at(0, 1), 0).memo;
    const b = chaseLine(a, 'jewel_plinth', at(0, 2), 1000);
    expect(b.line).toBe('Marble 2 of 4');
    const c = chaseLine(b.memo, 'jewel_plinth', at(0, 3), 2000);
    expect(c.line).toBeNull();
    expect(c.waitMs).toBe(1000 + CHASE_LINE_GAP_MS - 2000);
    const d = chaseLine(c.memo, 'jewel_plinth', at(0, 4), 1000 + CHASE_LINE_GAP_MS);
    expect(d.line).toBe('Marble 4 of 4');
    expect(chaseLine(d.memo, 'jewel_plinth', at(0, 4), 9e9).line).toBeNull();
  });

  it('the last part in says the thing is ready; a part already full is not said again', () => {
    const a = chaseLine(null, 'jewel_plinth', at(0, 4, 2), 0).memo;
    expect(chaseLine(a, 'jewel_plinth', at(1, 4, 2), 1).line).toBe('Jewel Plinth: every part is in. Off to the bench!');
    const full = chaseLine(null, 'jewel_plinth', at(1, 4, 2), 0).memo;
    expect(chaseLine(full, 'jewel_plinth', at(5, 9, 9), 1).line).toBeNull();
  });

  it('spent parts are remembered lower, so earning them back counts again; a new chase starts fresh', () => {
    const a = chaseLine(null, 'jewel_plinth', at(0, 3), 0).memo;
    const spent = chaseLine(a, 'jewel_plinth', at(0, 1), 10);
    expect(spent.line).toBeNull();
    expect(chaseLine(spent.memo, 'jewel_plinth', at(0, 2), 20).line).toBe('Marble 2 of 4');
    expect(chaseLine(a, 'cinderheart', chaseParts('cinderheart', {})!, 30).line).toBeNull();
  });
});
