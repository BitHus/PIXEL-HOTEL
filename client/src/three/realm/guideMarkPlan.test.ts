import { describe, expect, it } from 'vitest';
import { aimLeads, isPunchMarkStep, LAND_MARK, type LandMarkWorld, landMarkGlow, landMarkSeed, landMarkStep, nearestPlantTop, nearestPunch, pickLandMark, punchRank, sameLandMark } from './guideMarkPlan.ts';

/** Flat grass lawn: top block y 4 (stand level 5), dirt under it, stone below. */
const lawn = (x: number, y: number, z: number): string => (y > 4 ? '' : y === 4 ? 'grass' : y >= 2 ? 't:dirt' : 't:stone');

function world(over: Partial<LandMarkWorld> = {}): LandMarkWorld {
  return {
    feet: { x: 10.5, y: 5, z: 10.5 },
    kindAt: lawn,
    groundAt: () => 5,
    blocked: () => false,
    plantable: () => true,
    reach: { side: 3, up: 2, down: 2 },
    drops: [],
    plants: [],
    now: 1000,
    hasSeed: true,
    ...over,
  };
}

describe('land mark: which step has one', () => {
  it('maps the chapter steps and nothing else', () => {
    expect(landMarkStep('punch')).toBe('punch');
    expect(landMarkStep('pickup_place')).toBe('pickup');
    expect(landMarkStep('first_seed')).toBe('seed');
    expect(landMarkStep('plant_dirt')).toBe('plant');
    expect(landMarkStep('harvest_land')).toBe('harvest');
    expect(landMarkStep('harvest_turnip')).toBe('harvest_turnip');
    expect(landMarkStep('plant_turnip')).toBe('plant'); // FH-B
    expect(landMarkSeed('plant_turnip')).toBe('turnip_seed');
    for (const id of ['plant_dirt', 'punch', 'toString', null]) expect(landMarkSeed(id)).toBeNull();
    for (const id of ['land_walk', 'pour', 'stone_seed', 'toString', '', null]) expect(landMarkStep(id)).toBeNull();
  });
  it('H1: only punch-mark steps let seeds in hand punch the mark', () => {
    for (const id of ['punch', 'pickup_place', 'first_seed']) expect(isPunchMarkStep(id)).toBe(true);
    for (const id of ['plant_turnip', 'plant_dirt', 'harvest_land', 'land_walk', null]) expect(isPunchMarkStep(id)).toBe(false);
  });
});

describe('land mark: punchRank', () => {
  it('dirt-like kinds first, stone only when asked, never the road, air or bedrock', () => {
    for (const k of ['grass', 't:dirt', 'dirt', 't:sand', 't:moss']) expect(punchRank(k, false), k).toBe(0);
    expect(punchRank('t:stone', true)).toBe(1);
    expect(punchRank('stone', true)).toBe(1);
    expect(punchRank('t:stone', false)).toBe(-1);
    for (const k of ['', 'air', 'bedrock', 'lava', 't:path', 't:cobble', 'water']) expect(punchRank(k, true), k).toBe(-1);
  });
});

describe('land mark: punch and first seed', () => {
  it('marks the nearest dirt block, never the one under the feet', () => {
    const m = pickLandMark('punch', world({ feet: { x: 10.9, y: 5, z: 10.5 } }));
    expect(m).toEqual({ shape: 'block', cell: { x: 11, y: 4, z: 10 }, at: { x: 11.5, y: 4.5, z: 10.5 }, calm: false, flat: true });
  });
  it('is stable: a tie goes to the lower z, then the lower x, whatever the call', () => {
    const a = nearestPunch(world(), true);
    expect(a).toEqual({ x: 10, y: 4, z: 9 }); // the four neighbours tie: the scan's first
    for (let i = 0; i < 5; i++) expect(nearestPunch(world(), true)).toEqual(a);
  });
  it('dirt wins over a nearer stone; the seed step never marks stone', () => {
    // Stone everywhere but one dirt block 5 columns east.
    const k = (x: number, y: number, z: number): string => (y > 4 ? '' : x === 15 && z === 10 && y === 4 ? 't:dirt' : 't:stone');
    expect(nearestPunch(world({ kindAt: k }), true)).toEqual({ x: 15, y: 4, z: 10 });
    const onlyStone = (_x: number, y: number): string => (y > 4 ? '' : 't:stone');
    expect(pickLandMark('punch', world({ kindAt: onlyStone }))?.cell).toEqual({ x: 10, y: 4, z: 9 });
    expect(pickLandMark('seed', world({ kindAt: onlyStone }))).toBeNull();
  });
  it('skips blocked blocks (protected, planted) and the road; null when nothing is left', () => {
    const blocked = (x: number): boolean => x <= 10;
    expect(nearestPunch(world({ blocked }), false)).toEqual({ x: 11, y: 4, z: 10 });
    expect(nearestPunch(world({ blocked: () => true }), true)).toBeNull();
    expect(nearestPunch(world({ kindAt: (_x, y) => (y > 4 ? '' : 't:path') }), true)).toBeNull();
    expect(nearestPunch(world({ groundAt: () => -1 }), true)).toBeNull();
  });
  it('takes a lower block whose side shows when the top block is no mark', () => {
    // A cobble cap on every column; column (12, 10) is a pit down to y 2, so the dirt at (11, 3, 10) shows its side.
    const k = (x: number, y: number, z: number): string => {
      if (x === 12 && z === 10) return y <= 2 ? 't:stone' : '';
      return y > 4 ? '' : y === 4 ? 't:cobble' : 't:dirt';
    };
    const g = (x: number, z: number): number => (x === 12 && z === 10 ? 3 : 5);
    expect(nearestPunch(world({ kindAt: k, groundAt: g }), false)).toEqual({ x: 11, y: 3, z: 10 });
  });
  it('ignores a cliff top out of the level band and columns beyond the radius', () => {
    const g = (x: number): number => (x === 10 ? 5 : 12);
    const k = (x: number, y: number): string => (y < (x === 10 ? 5 : 12) ? 'grass' : '');
    const m = nearestPunch(world({ kindAt: k, groundAt: g }), false);
    expect(m?.x).toBe(10); // only the avatar's own row of columns is level with it
    const far = (x: number, y: number): string => (y > 4 ? '' : Math.abs(x - 10) > LAND_MARK.r ? 'grass' : 't:path');
    expect(nearestPunch(world({ kindAt: far }), false)).toBeNull();
  });
  it('keeps the last block while it is about as near (no hopping), lets go when it is far or gone', () => {
    const prev = { x: 12, y: 4, z: 10 };
    expect(nearestPunch(world(), false, prev)).toEqual(prev); // 2 columns away, the nearest is 1: within keep
    expect(nearestPunch(world(), false, { x: 15, y: 4, z: 10 })).toEqual({ x: 10, y: 4, z: 9 });
    expect(nearestPunch(world({ blocked: (x, _y, z) => x === 12 && z === 10 }), false, prev)).toEqual({ x: 10, y: 4, z: 9 });
    const again = pickLandMark('punch', world(), pickLandMark('punch', world({ feet: { x: 11.9, y: 5, z: 10.5 } })));
    expect(again?.cell).toEqual({ x: 12, y: 4, z: 10 });
  });
});

describe('land mark: plant', () => {
  it('needs a seed in the bag', () => {
    expect(pickLandMark('plant', world({ hasSeed: false }))).toBeNull();
  });
  it('marks the top of the nearest free block in reach', () => {
    const m = pickLandMark('plant', world({ feet: { x: 10.2, y: 5, z: 10.5 } }));
    expect(m).toEqual({ shape: 'top', cell: { x: 9, y: 4, z: 10 }, at: { x: 9.5, y: 5, z: 10.5 }, calm: false });
  });
  it('a block in reach wins over a nearer one out of reach; beyond reach only when none is in it; null when none', () => {
    const feet = { x: 10.5, y: 5, z: 10.5 };
    // In reach only (13, 10); a nearer free block exists but reach is 0 to the side for this test.
    const w = world({ feet, reach: { side: 0, up: 2, down: 2 }, plantable: (x, _y, z) => x === 13 && z === 10 });
    expect(nearestPlantTop(w)).toEqual({ x: 13, y: 4, z: 10 }); // none in reach: the nearest within the radius
    const two = world({ feet, reach: { side: 1, up: 2, down: 0 }, groundAt: (x) => (x === 11 ? 3 : 5), kindAt: lawn });
    // (11, *) columns are 2 lower: out of the down reach of 0... the top at y 2 is dy -3 from the feet level.
    expect(nearestPlantTop(two)).toEqual({ x: 10, y: 4, z: 9 });
    expect(nearestPlantTop(world({ plantable: () => false }))).toBeNull();
  });
});

describe('land mark: pickup', () => {
  it('marks the nearest drop; without drops the next block to punch, null when there is none either', () => {
    expect(pickLandMark('pickup', world())).toEqual(pickLandMark('punch', world()));
    expect(pickLandMark('pickup', world({ blocked: () => true }))).toBeNull();
    const drops = [
      { x: 14.5, z: 10.5, lvl: 5 },
      { x: 11.5, z: 10.5, lvl: 4 },
      { x: 9.5, z: 10.5, lvl: 5 },
    ];
    expect(pickLandMark('pickup', world({ drops }))).toEqual({ shape: 'drop', cell: { x: 11, y: 4, z: 10 }, at: { x: 11.5, y: 4.3, z: 10.5 }, calm: false });
  });
});

describe('land mark: harvest', () => {
  const plants = [
    { x: 20, y: 4, z: 10, plantedAt: 100, readyAt: 500 },
    { x: 12, y: 4, z: 10, plantedAt: 200, readyAt: 5000 },
    { x: 11, y: 4, z: 10, plantedAt: 50, readyAt: 9000 },
    { x: 30, y: 4, z: 10, plantedAt: 0, readyAt: 400 },
  ];
  it('marks only unspliced turnips for cooking, even after planting the last seed', () => {
    const turnip = { x: 14, y: 4, z: 10, plantedAt: 50, readyAt: 5000, seed: 'turnip_seed' } as const;
    const others = [
      { ...turnip, x: 11, seed: 'potato_seed', readyAt: 200 },
      { ...turnip, x: 12, with: 'dirt_seed', readyAt: 300 },
    ] as const;
    const w = world({ plants: [...others, turnip], hasSeed: false });
    expect(pickLandMark('harvest_turnip', w)).toMatchObject({ cell: { x: 14 }, calm: true });
    expect(pickLandMark('harvest_turnip', { ...w, now: 5000 })).toMatchObject({ cell: { x: 14 }, calm: false });
    expect(pickLandMark('harvest_turnip', { ...w, plants: others })).toBeNull();
    // TESTER 20 DEC CLARITY 4: 'any grown plant counts': with the turnip still growing, a grown plant is marked (lively)
    expect(pickLandMark('harvest', w)).toMatchObject({ calm: false });
    expect([11, 12]).toContain(pickLandMark('harvest', w)?.cell.x);
    expect(pickLandMark('harvest', { ...w, now: 100 })).toMatchObject({ cell: { x: 14 }, calm: true });
    expect(pickLandMark('harvest', { ...w, plants: others })?.cell.x).toBe(11);
  });
  it('marks the nearest grown plant, lively', () => {
    const m = pickLandMark('harvest', world({ plants, now: 1000 }));
    expect(m?.cell).toEqual({ x: 20, y: 4, z: 10 });
    expect(m?.shape).toBe('plant');
    expect(m?.calm).toBe(false);
  });
  it('none grown: the plant ready first, calm (CLARITY 4: never the newest unripe one)', () => {
    const m = pickLandMark('harvest', world({ plants, now: 300 }));
    expect(m?.cell).toEqual({ x: 30, y: 4, z: 10 });
    expect(m?.calm).toBe(true);
  });
  it('same age: the nearest, then x; null without plants', () => {
    const twins = [
      { x: 14, y: 4, z: 10, plantedAt: 7, readyAt: 9000 },
      { x: 8, y: 4, z: 10, plantedAt: 7, readyAt: 9000 },
      { x: 12, y: 4, z: 10, plantedAt: 7, readyAt: 9000 },
    ];
    expect(pickLandMark('harvest', world({ plants: twins }))?.cell).toEqual({ x: 8, y: 4, z: 10 }); // 8 and 12 are as near: the lower x
    expect(pickLandMark('harvest', world({ plants: [...twins].reverse() }))?.cell).toEqual({ x: 8, y: 4, z: 10 });
    expect(pickLandMark('harvest', world())).toBeNull();
  });
});

describe('one highlight on the land (owner 30 Dec: two of them while waiting for the plant)', () => {
  const idle = { acting: false, block: false, pointing: false };
  it('walking about on a phone, only the plant you wait for is marked; no mark = the aim box as always', () => {
    expect(aimLeads({ calm: true }, idle)).toBe(false);
    expect(aimLeads({ calm: false }, idle)).toBe(false);
    expect(aimLeads(null, idle)).toBe(true);
  });
  it('a finger at work shows what it hits; only a waiting mark gives way to a block in the hand or the mouse', () => {
    for (const calm of [true, false]) expect(aimLeads({ calm }, { ...idle, acting: true })).toBe(true);
    for (const h of [{ ...idle, block: true }, { ...idle, pointing: true }]) {
      expect(aimLeads({ calm: true }, h)).toBe(true);
      expect(aimLeads({ calm: false }, h)).toBe(false);
    }
  });
});

describe('land mark: look', () => {
  it('pulses, but stands still under reduced motion and when calm', () => {
    const lively = new Set([0, 0.1, 0.2, 0.3].map((t) => landMarkGlow(t, false, false)));
    expect(lively.size).toBeGreaterThan(1);
    expect(new Set([0, 0.1, 0.2, 0.3].map((t) => landMarkGlow(t, false, true))).size).toBe(1);
    expect(new Set([0, 0.1, 0.2, 0.3].map((t) => landMarkGlow(t, true, false))).size).toBe(1);
    expect(landMarkGlow(0, true, false)).toBeLessThan(landMarkGlow(0, false, true));
  });
  it('sameLandMark compares place, shape and calm', () => {
    const a = pickLandMark('punch', world());
    expect(sameLandMark(a, pickLandMark('punch', world()))).toBe(true);
    expect(sameLandMark(a, null)).toBe(false);
    expect(sameLandMark(null, null)).toBe(true);
    expect(sameLandMark(a, pickLandMark('plant', world()))).toBe(false);
  });
});
