import { describe, expect, it } from 'vitest';
import { getFurnitureType } from '@pixel-hotel/shared';
import guide from '../../../../shared/data/guideV2.json';
import hub from '../../../../shared/data/shopHub.json';
import { decorateLine, decoratePhase, decorateTarget, decorPieceInBag, tavernPieceCount, type DecoratePhase } from './decorateTarget.ts';
import { panelMarkSelectors } from './guideFocus.ts';

const wall = { kind: 'building', building: 'tavern', object: 'back_wall' } as const;

describe('decorateTarget (cold reader round 3: the wall step marked the register)', () => {
  it('no wall piece in the bag: the coins pill (CALM SCREEN 20 DEC: it opens the catalog); one in the bag: the Bag', () => {
    expect(decorateTarget('decorate', wall, 'buy')).toEqual({ kind: 'hudButton', button: 'gems' });
    expect(decorateTarget('decorate', wall, 'bag')).toEqual({ kind: 'hudButton', button: 'hotbar' });
  });
  it('T13C-2: away from the tavern a piece in the bag says go inside, marks no HUD button, and the Catalog Buy stops glowing', () => {
    expect(decorateLine('bag', false)?.line).toBe('Go into your tavern, then open your bag');
    expect(decorateLine('leave_build', false)?.line).toMatch(/tavern/);
    expect(decorateTarget('decorate', wall, 'bag', false)).toBeNull();
    expect(decorateTarget('decorate', wall, 'buy', false)).toEqual({ kind: 'hudButton', button: 'gems' });
    // In the tavern nothing changes.
    expect(decorateLine('bag', true)?.line).toBe('Open your bag, tap the piece, then Place');
    expect(decorateTarget('decorate', wall, 'bag', true)).toEqual({ kind: 'hudButton', button: 'hotbar' });
    // The item itself opens confirmation. Never mark a second purchase after it lands in the bag.
    const buy = '.hub-card[data-id="chair"]:not(.poor)';
    expect(panelMarkSelectors('decorate', null, false)).toContain(buy);
    expect(panelMarkSelectors('decorate', null, false)).toContain('.hub-card[data-wall]:not(.poor):not(.owned)');
    expect(panelMarkSelectors('decorate', null, false).some(s => s.includes('hub-info-act'))).toBe(false);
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
    for (const ph of ['aim', 'place'] as const) expect(decorateLine(ph)?.line).not.toMatch(/bag/i);
    expect(decorateLine('aim')?.line).toMatch(/wall/i);
    expect(decorateLine('place')?.line).toMatch(/Place/);
    // the ghost is the thing: no HUD mark competes
    expect(decorateTarget('decorate', wall, 'aim')).toBeNull();
    expect(decorateTarget('decorate', wall, 'place')).toBeNull();
  });
  it('after Cancel: the bag (build closed) or first close Build (build left on)', () => {
    expect(v(true, false, null)).toBe('bag');
    expect(decorateLine('bag')?.line).toBe('Open your bag, tap the piece, then Place');
    expect(v(true, true, null)).toBe('leave_build');
    expect(decorateTarget('decorate', wall, 'leave_build')).toEqual({ kind: 'hudButton', button: 'build' });
  });
  it('no piece yet = the step\'s own line and the Catalog; T15B-1: any other piece being placed also leads to Place', () => {
    expect(v(false, false, null)).toBe('buy');
    expect(v(false, true, null)).toBe('buy');
    // FIRST HOUR 18 DEC: the buy phase names the Catalog path (the pill said only 'Decorate'), and the chair (25 Dec: chair first) is in First buys.
    expect(decorateLine('buy')?.line).toMatch(/gems.*chair/);
    expect(hub.featured.keys).toContain('furniture:chair');
    expect(guide.steps.find(s => s.id === 'decorate')?.hint).toMatch(/tap a chair.*confirm/i);
    expect(v(false, true, { wall: false, valid: true })).toBe('place');
    expect(v(false, true, { wall: false, valid: false })).toBe('aim_free');
    expect(decorateLine('aim_free')?.line).not.toMatch(/wall/i);
  });
  it('every line at most 8 words', () => {
    for (const ph of ['buy', 'bag', 'leave_build', 'aim', 'aim_free', 'place'] as DecoratePhase[]) {
      const l = decorateLine(ph);
      if (l) expect(l.line.split(/\s+/).length).toBeLessThanOrEqual(8);
    }
  });
});

describe('T15B-1 the decorate step cannot loop on a First buys piece', () => {
  const types: Record<string, { wall?: boolean; placeIn: string }> = {
    lamp: { placeIn: 'shop' },
    bar_stool: { placeIn: 'both' },
    mug_shelf: { wall: true, placeIn: 'both' },
    bed: { placeIn: 'hotel' },
  };
  const t = (id: string) => types[id] ?? { placeIn: 'hotel' };
  it('every First buys piece in the real data can stand in the tavern, so buying one always leads to a placing that ticks', () => {
    const keys = (hub.featured.keys as string[]).filter((k) => k.startsWith('furniture:')).map((k) => k.slice('furniture:'.length));
    expect(keys.length).toBeGreaterThan(0);
    for (const id of keys) expect(decorPieceInBag([id], (x) => getFurnitureType(x)), id).toBe(id);
  });
  it('the step words (guideV2.json) ask for any piece, not only a wall piece', () => {
    const step = guide.steps.find((s: { id: string }) => s.id === 'decorate') as { text: string; event: string };
    expect(step.text).not.toMatch(/wall/i);
    expect(step.event).toBe('wall_piece_hung'); // the event progress3d sends for any new tavern piece (tavernPieceCount)
  });
  it('the bag piece: a wall piece first, else any tavern piece, never a hotel-only one', () => {
    expect(decorPieceInBag(['lamp', 'mug_shelf'], t)).toBe('mug_shelf');
    expect(decorPieceInBag(['bed', 'lamp'], t)).toBe('lamp');
    expect(decorPieceInBag(['bed'], t)).toBeNull();
  });
  it('27 DEC: the prep table of the level 2 gift is no new piece: not pointed at in the bag, and placing it does not end the step', () => {
    const real = (id: string) => getFurnitureType(id);
    expect(decorPieceInBag(['prep_table'], real)).toBeNull();
    expect(decorPieceInBag(['prep_table', 'chair'], real)).toBe('chair');
    const n = (...ids: string[]) => tavernPieceCount('shop', ids.map((typeId) => ({ typeId })), () => false);
    expect(n('table', 'prep_table')).toBe(n('table'));
    expect(n('table', 'chair')).toBe(n('table') + 1);
  });
  it('in the tavern every placed piece counts (a candle stand rises it); elsewhere only wall pieces', () => {
    const before = [{ typeId: 'bar_stool' }, { typeId: 'mug_shelf' }];
    const after = [...before, { typeId: 'lamp' }];
    const isWall = (id: string) => t(id).wall === true;
    expect(tavernPieceCount('shop', after, isWall)).toBeGreaterThan(tavernPieceCount('shop', before, isWall));
    expect(tavernPieceCount('hotel', after, isWall)).toBe(tavernPieceCount('hotel', before, isWall));
  });
});
