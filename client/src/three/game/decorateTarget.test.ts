import { describe, expect, it } from 'vitest';
import { decorateLine, decoratePhase, decorateTarget, type DecoratePhase } from './decorateTarget.ts';
import { panelMarkSelectors } from './guideFocus.ts';

const wall = { kind: 'building', building: 'tavern', object: 'back_wall' } as const;

describe('decorateTarget (cold reader round 3: the wall step marked the register)', () => {
  it('no wall piece in the bag: the Catalog button; one in the bag: the Bag', () => {
    expect(decorateTarget('decorate', wall, 'buy')).toEqual({ kind: 'hudButton', button: 'catalog' });
    expect(decorateTarget('decorate', wall, 'bag')).toEqual({ kind: 'hudButton', button: 'hotbar' });
  });
  it('T13C-2: away from the tavern a piece in the bag says go inside, marks no HUD button, and the Catalog Buy stops glowing', () => {
    expect(decorateLine('bag', false)?.short).toBe('Go to the tavern');
    expect(decorateLine('leave_build', false)?.line).toMatch(/tavern/);
    expect(decorateTarget('decorate', wall, 'bag', false)).toBeNull();
    expect(decorateTarget('decorate', wall, 'buy', false)).toEqual({ kind: 'hudButton', button: 'catalog' });
    // In the tavern nothing changes.
    expect(decorateLine('bag', true)?.short).toBe('Open your bag');
    expect(decorateTarget('decorate', wall, 'bag', true)).toEqual({ kind: 'hudButton', button: 'hotbar' });
    // The Catalog marks (Buy, a wall card, the tiles) only while no wall piece is in the bag: the glow asked for a second banner.
    const buy = '.ui-panel:has(.hub-card[data-wall].on) .hub-info-act:not(:disabled)';
    expect(panelMarkSelectors('decorate', null, false)).toContain(buy);
    expect(panelMarkSelectors('decorate', null, true)).not.toContain(buy);
    expect(panelMarkSelectors('decorate', null, true).some((s) => s.includes('hub-'))).toBe(false);
    expect(panelMarkSelectors('decorate', null, true, true)).toEqual([]);
  });
  it('other steps and no target keep what they had', () => {
    const barrel = { kind: 'building', building: 'tavern', object: 'brewing_barrel' } as const;
    expect(decorateTarget('brew', barrel, 'buy')).toBe(barrel);
    expect(decorateTarget('decorate', null, 'buy')).toBeNull();
    expect(decorateTarget(null, barrel, 'bag')).toBe(barrel);
  });
});

describe('T13B-1 the decorate step says the right thing in every sub-state', () => {
  const v = (bag: boolean, build: boolean, placing: { wall: boolean; valid: boolean } | null) => decoratePhase({ bagHasWallPiece: bag, buildOn: build, placing });
  it('right after the buy (ghost out, build mode on) it NEVER says "Open your bag" (it said so on live: the bag is hidden in build mode)', () => {
    // the bag holds the piece while its ghost is out
    expect(v(true, true, { wall: true, valid: false })).toBe('aim');
    expect(v(true, true, { wall: true, valid: true })).toBe('place');
    for (const ph of ['aim', 'place'] as const) expect(decorateLine(ph)?.short).not.toMatch(/bag/i);
    expect(decorateLine('aim')?.line).toMatch(/wall/i);
    expect(decorateLine('place')?.line).toMatch(/Place/);
    // the ghost is the thing: no HUD mark competes
    expect(decorateTarget('decorate', wall, 'aim')).toBeNull();
    expect(decorateTarget('decorate', wall, 'place')).toBeNull();
  });
  it('after Cancel: the bag (build closed) or first close Build (build left on)', () => {
    expect(v(true, false, null)).toBe('bag');
    expect(decorateLine('bag')?.short).toBe('Open your bag');
    expect(v(true, true, null)).toBe('leave_build');
    expect(decorateTarget('decorate', wall, 'leave_build')).toEqual({ kind: 'hudButton', button: 'build' });
  });
  it('no piece yet = the step\'s own line and the Catalog; another piece being placed = finish that first', () => {
    expect(v(false, false, null)).toBe('buy');
    expect(v(false, true, null)).toBe('buy');
    expect(decorateLine('buy')).toBeNull();
    expect(v(false, true, { wall: false, valid: true })).toBe('other');
  });
  it('every line at most 8 words', () => {
    for (const ph of ['buy', 'bag', 'leave_build', 'aim', 'place', 'other'] as DecoratePhase[]) {
      const l = decorateLine(ph);
      if (l) expect(l.line.split(/\s+/).length).toBeLessThanOrEqual(8);
    }
  });
});
