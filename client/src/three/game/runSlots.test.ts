import { describe, expect, it } from 'vitest';
import { RUN_FOOD, RUN_POTION, runSlots } from './runSlots.ts';

const tool = (id: string): boolean => id.endsWith('_t');
const need = { pickaxe: 'pick_t', weapon: 'sword_t' };

describe('the bar in a run', () => {
  it('keeps your slots and fills the free ones', () => {
    expect(runSlots(['dirt', null, 'pick_t', null, null, null], need, 'crypt', tool)).toEqual(['dirt', 'sword_t', 'pick_t', RUN_POTION, RUN_FOOD, null]);
  });

  it('the mine has no lunch box', () => {
    expect(runSlots([null, null, null, null, null, null], need, 'mine', tool)).toEqual(['pick_t', 'sword_t', RUN_POTION, null, null, null]);
  });

  it('a full bar gives up what has no use there, last first, tools as the last', () => {
    expect(runSlots(['axe_t', 'dirt', 'stone', 'seed', 'rod_t', 'chair'], need, 'crypt', tool)).toEqual(['axe_t', RUN_FOOD, RUN_POTION, 'sword_t', 'rod_t', 'pick_t']);
    expect(runSlots(['axe_t', 'rod_t', 'shovel_t', 'pick_t', 'a', 'b'], need, 'crypt', tool)).toEqual(['axe_t', 'rod_t', RUN_FOOD, 'pick_t', RUN_POTION, 'sword_t']);
  });

  it('leaves the saved bar alone', () => {
    const own = ['dirt', null, null, null, null, null];
    runSlots(own, need, 'crypt', tool);
    expect(own).toEqual(['dirt', null, null, null, null, null]);
  });
});
