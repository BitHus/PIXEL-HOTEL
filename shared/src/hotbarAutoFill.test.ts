import { describe, expect, it } from 'vitest';
import { hotbarAutoFill, hotbarBare, hotbarNewFill, hotbarUseMove } from './hotbarAutoFill.ts';
import { createNewPlayer } from './newPlayer.ts';

const inv = (hotbar: (string | null)[], bagMat: (string | null)[], materials: Record<string, number>) =>
  ({ hotbar, materials, bag: { furniture: [], materials: bagMat } }) as never;

describe('hotbarAutoFill (I2c)', () => {
  it('puts the first bag seed into the first free slot', () => {
    const r = hotbarAutoFill(inv([null, null], ['wood', 'turnip_seed'], { wood: 4, turnip_seed: 2 }));
    expect(r.move).toEqual({ from: { area: 'materials', index: 1 }, slot: 0 });
    expect(r.done).toBe(true);
  });
  it('skips taken slots and empty counts', () => {
    const r = hotbarAutoFill(inv(['bench', null], ['turnip_seed', 'dirt'], { turnip_seed: 0, dirt: 3 }));
    expect(r.move).toEqual({ from: { area: 'materials', index: 1 }, slot: 1 });
  });
  it('does nothing without a seed or block, and waits', () => {
    expect(hotbarAutoFill(inv([null], ['wood'], { wood: 4 }))).toEqual({ done: false, move: null });
  });
  it('does nothing with a full hotbar, and waits', () => {
    expect(hotbarAutoFill(inv(['bench', 'bench'], ['dirt'], { dirt: 1 }))).toEqual({ done: false, move: null });
  });
  it('is done when the hotbar already holds a seed or block', () => {
    expect(hotbarAutoFill(inv(['dirt', null], ['turnip_seed'], { dirt: 1, turnip_seed: 1 }))).toEqual({ done: true, move: null });
  });
});

describe('hotbarBare (LF9 / I2c)', () => {
  const bare = (hotbar: (string | null)[], materials: Record<string, number>, furniture: unknown[] = []) => hotbarBare({ hotbar, materials, furniture } as never);
  it('a new player (crops, wood and cloth only, empty hotbar) sees no empty slots', () => {
    expect(bare([null, null, null, null, null, null], { wood: 4, cloth: 2, turnip: 2, potato: 1 })).toBe(true);
  });
  it('the real new player is bare', () => {
    const s = createNewPlayer(undefined, 0);
    expect(hotbarBare({ hotbar: s.hotbar, materials: s.player.materials, furniture: s.items.filter((i) => i.roomId === null) })).toBe(true);
  });
  it('the first seed, block or unplaced furniture brings the slots back', () => {
    expect(bare([null, null], { turnip_seed: 1 })).toBe(false);
    expect(bare([null, null], { dirt: 2 })).toBe(false);
    expect(bare([null, null], {}, [{ uid: 1, typeId: 'bench' }])).toBe(false);
  });
  it('a used-up seed (count 0) does not count; any filled slot shows the bar', () => {
    expect(bare([null], { turnip_seed: 0 })).toBe(true);
    expect(bare(['bench', null], {})).toBe(false);
  });
});

describe('hotbarNewFill (owner 5 Dec)', () => {
  const f = (typeId: string, roomId: number | null = null) => ({ uid: 1, typeId, ownerId: 1, roomId, x: 0, y: 0, facing: 'down', onItemUid: null });
  const bagInv = (hotbar: (string | null)[], bagFurn: (string | null)[], bagMat: (string | null)[], materials: Record<string, number>, furniture: unknown[] = []) =>
    ({ hotbar, materials, furniture, bag: { furniture: bagFurn, materials: bagMat } }) as never;

  it('the first time on a device marks everything owned as seen and moves nothing', () => {
    const r = hotbarNewFill(bagInv(['dirt', null], ['bench'], ['turnip_seed', 'wood'], { dirt: 2, turnip_seed: 1, wood: 4 }, [f('bench')]), null);
    expect(r.move).toBeNull();
    expect([...r.seen].sort()).toEqual(['bench', 'dirt', 'turnip_seed']);
  });
  it('a new furniture piece goes to the first free slot and is seen', () => {
    const r = hotbarNewFill(bagInv(['dirt', null, null], [null, 'claw_toy_blocks'], [], { dirt: 2 }, [f('claw_toy_blocks')]), ['dirt']);
    expect(r.move).toEqual({ from: { area: 'furniture', index: 1 }, slot: 1 });
    expect(r.seen).toContain('claw_toy_blocks');
  });
  it('a new seed or block goes too, a plain material never', () => {
    const r = hotbarNewFill(bagInv([null], [], ['wood', 'clay'], { wood: 3, clay: 1 }), []);
    expect(r.move).toEqual({ from: { area: 'materials', index: 1 }, slot: 0 });
    expect(hotbarNewFill(bagInv([null], [], ['wood'], { wood: 3 }), []).move).toBeNull();
  });
  it('a thing seen before stays in the bag (the player moved it there)', () => {
    expect(hotbarNewFill(bagInv([null, null], ['bench'], [], {}, [f('bench')]), ['bench']).move).toBeNull();
  });
  it('a bag slot with no unplaced piece or an empty count does not move', () => {
    expect(hotbarNewFill(bagInv([null], ['bench'], ['clay'], { clay: 0 }, [f('bench', 2)]), []).move).toBeNull();
  });
  it('keeps the reserved slots free and still marks the new ids seen', () => {
    const r = hotbarNewFill(bagInv(['dirt', null], ['bench'], [], { dirt: 1 }, [f('bench')]), ['dirt'], 1);
    expect(r.move).toBeNull();
    expect(r.seen).toContain('bench');
  });
  it('a full hotbar moves nothing; the new id is seen, so it never jumps in later', () => {
    const full = hotbarNewFill(bagInv(['dirt'], ['bench'], [], { dirt: 1 }, [f('bench')]), ['dirt']);
    expect(full.move).toBeNull();
    expect(hotbarNewFill(bagInv([null], ['bench'], [], {}, [f('bench')]), full.seen).move).toBeNull();
  });
  it('several new things arrive one move per call', () => {
    const a = hotbarNewFill(bagInv([null, null], ['bench', 'chair'], [], {}, [f('bench'), f('chair')]), []);
    expect(a.move).toEqual({ from: { area: 'furniture', index: 0 }, slot: 0 });
    const b = hotbarNewFill(bagInv(['bench', null], [null, 'chair'], [], {}, [f('bench'), f('chair')]), a.seen);
    expect(b.move).toEqual({ from: { area: 'furniture', index: 1 }, slot: 1 });
  });
});

describe('hotbarUseMove (owner 5 Dec)', () => {
  const l = (hotbar: (string | null)[], bagFurn: (string | null)[], bagMat: (string | null)[] = []) => ({ hotbar, bag: { furniture: bagFurn, materials: bagMat } }) as never;
  it('a bag stack takes the first free slot', () => {
    expect(hotbarUseMove(l(['dirt', null], [null, 'bench']), 'bench')).toEqual({ from: { area: 'furniture', index: 1 }, slot: 1 });
    expect(hotbarUseMove(l([null], [], ['clay']), 'clay')).toEqual({ from: { area: 'materials', index: 0 }, slot: 0 });
  });
  it('is null on the hotbar already, not in the bag, a full hotbar or only reserved slots', () => {
    expect(hotbarUseMove(l(['bench', null], []), 'bench')).toBeNull();
    expect(hotbarUseMove(l([null], []), 'bench')).toBeNull();
    expect(hotbarUseMove(l(['dirt'], ['bench']), 'bench')).toBeNull();
    expect(hotbarUseMove(l(['dirt', null], ['bench']), 'bench', 1)).toBeNull();
  });
});
