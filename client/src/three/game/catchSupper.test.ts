import { expect, it } from 'vitest';
import { CatchSupper } from './catchSupper.ts';

it('requires a new catch, a matching batch, hatch stock and service in order on every outing', () => {
  const goal = new CatchSupper();
  goal.caught('pebble_perch');
  expect(goal.step).toBeNull();
  for (let attempt = 0; attempt < 2; attempt++) {
    goal.start();
    goal.cooking('grilled_perch', 1);
    goal.caught('reed_minnow');
    expect(goal.step).toBe('catch');
    goal.caught('pebble_perch');
    goal.cooking('roasted_turnip', 2);
    goal.collected('grilled_perch', 1);
    expect(goal.step).toBe('cook');
    goal.cooking('grilled_perch', 2);
    goal.cooking('grilled_perch', 3);
    goal.collected('grilled_perch', 1);
    goal.collected('roasted_turnip', 2);
    expect(goal.step).toBe('collect');
    goal.collected('grilled_perch', 2);
    goal.stocked('potato_stew');
    expect(goal.served('grilled_perch')).toBe(false);
    expect(goal.step).toBe('stock');
    goal.stocked('grilled_perch');
    expect(goal.served('root_ale')).toBe(false);
    expect(goal.step).toBe('serve');
    expect(goal.served('grilled_perch')).toBe(true);
    expect(goal.step).toBe('done');
    expect(goal.served('grilled_perch')).toBe(false);
  }
});

it('counts hatch and night refills only when the refill moved Grilled perch', () => {
  const goal = new CatchSupper();
  goal.start();
  goal.caught('pebble_perch');
  goal.cooking('grilled_perch', 4);
  goal.collected('grilled_perch', 4);
  let bag: { grilled_perch?: number; potato_stew?: number } = { grilled_perch: 1, potato_stew: 2 };
  const other = goal.watchRefill(() => bag);
  bag = { grilled_perch: 1 };
  other(2);
  expect(goal.step).toBe('stock');
  const failed = goal.watchRefill(() => bag);
  failed(0);
  expect(goal.step).toBe('stock');
  const night = goal.watchRefill(() => bag);
  bag = {};
  night(1);
  expect(goal.step).toBe('serve');
  expect(goal.served('grilled_perch')).toBe(true);
});

it('explains bait, a spent catch and a missing turnip without changing bag contents', () => {
  const goal = new CatchSupper();
  goal.start();
  expect(goal.hint({}, true)).toContain('Remove bait');
  expect(goal.hint({}, false)).toBe('Catch a Pebble perch.');
  goal.caught('pebble_perch');
  expect(goal.hint({}, false)).toContain('another Pebble perch');
  expect(goal.hint({ pebble_perch: 1 }, false)).toContain('1 turnip');
  const bag = Object.freeze({ pebble_perch: 1, turnip: 1 });
  expect(goal.hint(bag, true)).toBe('Cook Grilled perch at the stove.');
});
