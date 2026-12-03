import { describe, expect, it } from 'vitest';
import { CHAIN_LINE_MAX, chainLine, chainPitch, chainStep, chainSteps } from './chainPitch.ts';
import { FORGE } from './forge.ts';
import { CATCH_TYPES } from './fish.ts';
import { CROP_TYPES, FOOD_TYPES, MATERIAL_TYPES } from './materials.ts';
import { SPLICE_RECIPES } from './spliceData.ts';

const START = { materials: { turnip: 2, potato: 1, wood: 4, cloth: 2 } };
const EMPTY = { materials: {} };
/** Calm words only (GP3 rules: no pressure, no timers, no urgency). */
const PRESSURE = /\b(now|hurry|quick|fast|before|last|only|limited|expires?|today|soon)\b|!/i;

describe('chainPitch (GP3-6)', () => {
  it('turnip with the start bag points at the root ale brew', () => {
    expect(chainPitch(START, 'turnip')).toBe('Turnip -> brew a root ale at the barrel');
  });

  it('a lone turnip picks the dish the bag can make (fewest missing inputs)', () => {
    expect(chainPitch({ materials: { turnip: 1 } }, 'turnip')).toBe('Turnip -> cook a roasted turnip at the stove');
  });

  it('ore smelts into its bar at the forge, with the data ore count', () => {
    expect(chainPitch(EMPTY, 'copper_ore')).toBe(`Copper ore -> smelt ${FORGE.orePerBar} into a copper bar at the forge`);
  });

  it('a bar points at the next forge piece for the gear owned', () => {
    const first = chainStep(EMPTY, 'iron_bar');
    expect(first).toBeNull(); // nothing owned yet: every first tier takes copper
    const withCopper = chainStep({ materials: {}, gear: ['copper_sword', 'leather_armor', 'copper_pickaxe', 'copper_axe', 'copper_shovel', 'copper_reel_rod', 'bucket'] }, 'iron_bar');
    expect(withCopper?.station).toBe('forge');
    expect(withCopper?.makes?.startsWith('iron_')).toBe(true);
    expect(chainStep(EMPTY, 'copper_bar')?.makes).toBe('copper_shovel'); // the piece closest to done (2 bars)
  });

  it('a seed says what it grows; drinks and dishes end at the taps and the menu', () => {
    expect(chainPitch(EMPTY, 'turnip_seed')).toBe('Turnip seeds -> plant it on soil, it grows a turnip');
    expect(chainPitch(EMPTY, 'root_ale')).toBe('Root ale -> pour it for your guests at the taps');
    expect(chainStep(EMPTY, 'roasted_turnip')?.station).toBe('menu');
  });

  it('wood leads to a workshop recipe', () => {
    expect(chainStep(START, 'wood')?.station).toBe('workshop');
  });

  it('every crop, cookable fish and ore has a pitch', () => {
    for (const c of CROP_TYPES) expect(chainPitch(EMPTY, c.id), c.id).not.toBeNull();
    for (const c of CROP_TYPES) expect(chainPitch(EMPTY, c.seed), c.seed).not.toBeNull();
    for (const f of CATCH_TYPES.filter((x) => x.kind === 'fish' && FOOD_TYPES.some((d) => (d.inputs as Record<string, number>)[x.id]))) expect(chainPitch(EMPTY, f.id), f.id).not.toBeNull();
    for (const s of FORGE.smelting) expect(chainPitch(EMPTY, s.ore), s.ore).not.toBeNull();
  });

  it('every line is short, calm and never names a splice result', () => {
    const secret = new Set<string>(SPLICE_RECIPES.map((r) => r.result));
    for (const m of MATERIAL_TYPES) {
      const p = chainPitch(START, m.id);
      if (p === null) continue;
      expect(p.length, p).toBeLessThanOrEqual(72);
      expect(p, p).not.toMatch(PRESSURE);
      const s = chainStep(START, m.id)!;
      if (m.group === 'seed') expect(secret.has(s.makes ?? ''), p).toBe(false);
      const line = chainLine(START, m.id)!;
      expect(line, line).not.toMatch(PRESSURE);
    }
  });

  it('unknown ids and furniture give null; same input, same output', () => {
    expect(chainPitch(EMPTY, 'no_such_item')).toBeNull();
    expect(chainPitch(EMPTY, 'chair')).toBeNull();
    expect(chainPitch(START, 'potato')).toBe(chainPitch(START, 'potato'));
  });
});

describe('chainSteps / chainLine (GP3-12 loop arrows)', () => {
  it('a seed walks the loop down to the taps in 3 steps', () => {
    const steps = chainSteps(START, 'turnip_seed');
    expect(steps.map((s) => s.station)).toEqual(['soil', 'barrel', 'taps']);
    expect(chainLine(START, 'turnip_seed')).toBe('Next: Turnip, grown -> Root ale at the barrel -> the taps');
  });

  it('ore -> bar -> gear piece', () => {
    expect(chainLine(EMPTY, 'copper_ore')).toBe('Next: Copper bar at the forge -> Copper shovel at the forge');
  });

  it('never more than CHAIN_LINE_MAX steps and never back on itself', () => {
    for (const m of MATERIAL_TYPES) {
      const steps = chainSteps(START, m.id);
      expect(steps.length).toBeLessThanOrEqual(CHAIN_LINE_MAX);
      const made = steps.map((s) => s.makes).filter((x) => x !== null);
      expect(new Set(made).size).toBe(made.length);
      expect(made).not.toContain(m.id);
    }
  });

  it('an item that leads nowhere has no line', () => {
    expect(chainLine(EMPTY, 'no_such_item')).toBeNull();
  });
});
