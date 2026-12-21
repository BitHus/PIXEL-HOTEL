import { describe, expect, it } from 'vitest';
import { FORGE } from './forge.ts';
import { CROP_TYPES } from './materials.ts';
import { loopArrow } from './loopArrows.ts';

describe('loop arrows (GP3-12)', () => {
  it('points ore at the forge after the mine, and says nothing for an empty bag', () => {
    expect(loopArrow('mine', {})).toBeNull();
    const ore = FORGE.smelting[0]!.ore;
    expect(loopArrow('mine', { [ore]: 6 })).toEqual({ station: 'forge', line: '6 ore in your bag: smelt it at the forge.' });
    expect(loopArrow('farm', { [ore]: 6 })).toBeNull();
  });
  it('points crops at the stove after the farm', () => {
    const crop = CROP_TYPES[0]!.id;
    const a = loopArrow('farm', { [crop]: 3 });
    expect(a?.station).toBe('stove');
    expect(a?.line).toBe('3 ingredients in your bag: cook them at the tavern stove.');
  });
});
