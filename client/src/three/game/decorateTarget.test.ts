import { describe, expect, it } from 'vitest';
import { decorateTarget } from './decorateTarget.ts';

const wall = { kind: 'building', building: 'tavern', object: 'back_wall' } as const;

describe('decorateTarget (cold reader round 3: the wall step marked the register)', () => {
  it('no wall piece in the bag: the Catalog button; one in the bag: the Bag', () => {
    expect(decorateTarget('decorate', wall, false)).toEqual({ kind: 'hudButton', button: 'catalog' });
    expect(decorateTarget('decorate', wall, true)).toEqual({ kind: 'hudButton', button: 'hotbar' });
  });
  it('other steps and no target keep what they had', () => {
    const barrel = { kind: 'building', building: 'tavern', object: 'brewing_barrel' } as const;
    expect(decorateTarget('brew', barrel, false)).toBe(barrel);
    expect(decorateTarget('decorate', null, false)).toBeNull();
    expect(decorateTarget(null, barrel, true)).toBe(barrel);
  });
});
