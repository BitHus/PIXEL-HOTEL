import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { defaultMode, Fingers, inStickZone, slid, stickOn, tapDoes, tapWalkOn } from './fingers.ts';
import { bodyCells, dragBase, fits, groundDir, MOVE_SPEED, moveStep, settle, standCell, stickVec } from './move.ts';
import { Aim, pickTarget, stillValid } from './target.ts';
import { DIRT, GRASS, LAVA, Realm, STONE } from './world.ts';

/** A flat test realm: stone up to y = 2, grass on y = 3 (stand level 4). */
function flat(w = 10, d = 10): Realm {
  const r = new Realm(w, 10, d);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) for (let y = 0; y < 4; y++) r.set(x, y, z, y === 3 ? GRASS : STONE);
  return r;
}

describe('voxel stick', () => {
  it('does nothing in the dead zone, is full at the radius and never more', () => {
    expect(stickVec(3, 2, 50).m).toBe(0);
    expect(stickVec(50, 0, 50).m).toBeCloseTo(1);
    expect(stickVec(200, 0, 50).m).toBe(1);
    const half = stickVec(0, 25, 50);
    expect(half.m).toBeGreaterThan(0.3);
    expect(half.m).toBeLessThan(0.5);
  });
  it('snaps near the 8 directions and stays analog between them', () => {
    const near = stickVec(50, 5, 50);
    expect(near.y).toBeCloseTo(0);
    const diag = stickVec(40, 37, 50);
    expect(diag.x).toBeCloseTo(diag.y);
    const between = stickVec(50, 20, 50);
    expect(Math.atan2(between.y, between.x)).toBeCloseTo(Math.atan2(20, 50));
  });
  it('the floating base follows a thumb past the radius', () => {
    expect(dragBase({ x: 0, y: 0 }, { x: 30, y: 0 }, 50)).toEqual({ x: 0, y: 0 });
    expect(dragBase({ x: 0, y: 0 }, { x: 80, y: 0 }, 50)).toEqual({ x: 30, y: 0 });
  });
  it('screen up walks away from the camera, screen right a quarter turn clockwise of it', () => {
    const up = groundDir(0, -1, 0, 1);
    expect(up.x).toBeCloseTo(0);
    expect(up.z).toBeCloseTo(-1);
    const right = groundDir(1, 0, 0, 1);
    expect(right.x).toBeCloseTo(1);
    expect(right.z).toBeCloseTo(0);
    fc.assert(
      fc.property(fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: 0, max: 6.28, noNaN: true }), (sx, sy, a) => {
        const g = groundDir(sx, sy, Math.sin(a), Math.cos(a));
        expect(Math.hypot(g.x, g.z)).toBeCloseTo(Math.hypot(sx, sy));
      }),
    );
  });
});

describe('voxel free movement', () => {
  it('walks on the flat at the asked distance', () => {
    const b = moveStep(flat(), { x: 2.5, y: 4, z: 2.5 }, MOVE_SPEED * 0.5, 0);
    expect(b.x).toBeCloseTo(4.5);
    expect([b.y, b.z]).toEqual([4, 2.5]);
  });
  it('slides along a wall: the part of the move into it stops, the rest goes on', () => {
    const r = flat();
    for (let z = 0; z < 10; z++) for (const y of [4, 5]) r.set(5, y, z, STONE);
    const b = moveStep(r, { x: 3.5, y: 4, z: 2.5 }, 2, 2);
    expect(b.x).toBeLessThan(4.71);
    expect(b.x).toBeGreaterThan(4.6);
    expect(b.z).toBeCloseTo(4.5);
    expect(b.y).toBe(4);
  });
  it('hops up a one-block step by itself, never a two-block wall, and not without head room', () => {
    const r = flat();
    r.set(5, 4, 2, DIRT);
    expect(moveStep(r, { x: 3.5, y: 4, z: 2.5 }, 2, 0).y).toBe(5);
    r.set(5, 5, 2, DIRT);
    expect(moveStep(r, { x: 3.5, y: 4, z: 2.5 }, 2, 0).x).toBeLessThan(4.71);
    const low = flat();
    low.set(5, 4, 2, DIRT);
    low.set(3, 6, 2, STONE);
    low.set(4, 6, 2, STONE);
    expect(moveStep(low, { x: 3.5, y: 4, z: 2.5 }, 2, 0).y).toBe(4);
  });
  it('steps down up to 3 blocks, stops at a deeper drop and at lava', () => {
    const r = flat();
    for (let y = 1; y <= 3; y++) r.set(5, y, 2, 0);
    expect(moveStep(r, { x: 3.5, y: 4, z: 2.5 }, 2, 0).y).toBe(1);
    const pit = flat();
    for (let y = 2; y <= 3; y++) pit.set(5, y, 2, 0);
    const two = moveStep(pit, { x: 4.5, y: 4, z: 2.5 }, 1, 0);
    expect(two.x).toBeCloseTo(5.5);
    expect(two.y).toBe(2);
    const deep = new Realm(10, 12, 10);
    for (let z = 0; z < 10; z++) for (let x = 0; x < 10; x++) for (let y = 0; y < (x < 5 ? 8 : 1); y++) deep.set(x, y, z, STONE);
    expect(moveStep(deep, { x: 3.5, y: 8, z: 2.5 }, 2, 0).x).toBeLessThan(5.31);
    const hot = flat();
    hot.set(5, 4, 2, LAVA);
    expect(moveStep(hot, { x: 3.5, y: 4, z: 2.5 }, 2, 0).x).toBeLessThan(4.71);
  });
  it('never ends inside a block (property)', () => {
    const r = flat(12, 12);
    for (const [x, z] of [
      [5, 5],
      [6, 5],
      [7, 8],
      [3, 8],
    ])
      r.set(x!, 4, z!, STONE);
    r.set(6, 5, 5, STONE);
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.double({ min: -0.6, max: 0.6, noNaN: true }), fc.double({ min: -0.6, max: 0.6, noNaN: true })), { maxLength: 40 }), (moves) => {
        let b = { x: 4.5, y: 4, z: 4.5 };
        for (const [dx, dz] of moves) {
          b = moveStep(r, b, dx, dz);
          expect(fits(r, b.x, b.z, b.y)).toBe(true);
        }
      }),
    );
  });
  it('the body covers 1 to 4 columns', () => {
    expect(bodyCells({ x: 2.5, y: 4, z: 2.5 })).toEqual([{ x: 2, y: 4, z: 2 }]);
    expect(bodyCells({ x: 2.9, y: 4, z: 2.9 })).toHaveLength(4);
  });
});

describe('voxel one target', () => {
  it('the fist targets the wall in front first, else the floor ahead; never behind', () => {
    const r = flat();
    const b = { x: 4.5, y: 4, z: 4.5 };
    expect(pickTarget(r, b, { x: 1, z: 0 }, 'fist')).toMatchObject({ kind: 'punch', x: 5, y: 3, z: 4 });
    r.set(5, 4, 4, DIRT);
    expect(pickTarget(r, b, { x: 1, z: 0 }, 'fist')).toMatchObject({ x: 5, y: 4, z: 4, n: [-1, 0, 0] });
    r.set(3, 4, 4, DIRT);
    expect(pickTarget(r, b, { x: -1, z: 0 }, 'fist')).toMatchObject({ x: 3, y: 4, z: 4 });
    const t = pickTarget(r, b, { x: 0, z: 1 }, 'fist')!;
    expect(t.z).toBeGreaterThanOrEqual(4);
  });
  it('a block tool targets the free cell in front at the feet, never the body, and the bottom layer is never punched', () => {
    const r = flat();
    const b = { x: 4.5, y: 4, z: 4.5 };
    expect(pickTarget(r, b, { x: 0, z: -1 }, DIRT)).toMatchObject({ kind: 'place', x: 4, y: 4, z: 3, n: [0, 1, 0] });
    const thin = new Realm(5, 4, 5);
    for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) thin.set(x, 0, z, STONE);
    expect(pickTarget(thin, { x: 2.5, y: 1, z: 2.5 }, { x: 1, z: 0 }, 'fist')).toBeNull();
  });
  it('a target goes stale when the avatar walks out of reach or the block breaks', () => {
    const r = flat();
    const b = { x: 4.5, y: 4, z: 4.5 };
    const t = pickTarget(r, b, { x: 1, z: 0 }, 'fist')!;
    expect(stillValid(r, b, t)).toBe(true);
    expect(stillValid(r, { x: 1.5, y: 4, z: 4.5 }, t)).toBe(false);
    r.set(t.x, t.y, t.z, 0);
    expect(stillValid(r, b, t)).toBe(false);
  });
});

describe('voxel take-over from a path', () => {
  it('a body halfway down a step is lifted out of the wall, so the stick cannot walk through it', () => {
    const r = flat();
    r.set(4, 4, 4, DIRT);
    const half = settle(r, { x: 5.1, y: 4, z: 4.5 });
    expect(fits(r, half.x, half.z, half.y)).toBe(true);
    expect(half.y).toBe(5);
    const free = { x: 2.5, y: 4, z: 2.5 };
    expect(settle(r, free)).toBe(free);
  });
  it('hanging over a ledge, a tap-walk starts from the column that holds the body up', () => {
    const r = flat();
    r.set(5, 3, 4, 0);
    expect(standCell(r, { x: 5.1, y: 4, z: 4.5 })).toEqual({ x: 4, y: 4, z: 4 });
    expect(standCell(r, { x: 4.5, y: 4, z: 4.5 })).toEqual({ x: 4, y: 4, z: 4 });
  });
});

describe('voxel aim', () => {
  it('a tapped target stays while you stand still, and the one in front wins after a step', () => {
    const r = flat();
    const b = { x: 4.5, y: 4, z: 4.5 };
    const aim = new Aim();
    aim.lock({ x: 3, y: 3, z: 4, kind: 'punch', n: [0, 1, 0] }, b);
    expect(aim.update(r, b, { x: 1, z: 0 }, 'fist', false)).toMatchObject({ x: 3 });
    expect(aim.update(r, { ...b, x: 5.2 }, { x: 1, z: 0 }, 'fist', false)!.x).toBeGreaterThan(5);
  });
  it('breaking the block or changing the tool picks again', () => {
    const r = flat();
    const b = { x: 4.5, y: 4, z: 4.5 };
    const aim = new Aim();
    const first = { ...aim.update(r, b, { x: 1, z: 0 }, 'fist', true)! };
    r.set(first.x, first.y, first.z, 0);
    expect(aim.update(r, b, { x: 1, z: 0 }, 'fist', true)).not.toMatchObject({ x: first.x, y: first.y, z: first.z });
    expect(aim.update(r, b, { x: 1, z: 0 }, DIRT, false)!.kind).toBe('place');
  });
});

describe('voxel fingers', () => {
  const W = 780;
  const H = 360;
  it('defaults: phone landscape Joystick, phone portrait and PC Both', () => {
    expect(defaultMode(true, W, H)).toBe('joystick');
    expect(defaultMode(true, H, W)).toBe('both');
    expect(defaultMode(false, 1280, 800)).toBe('both');
    expect([stickOn('tap'), tapWalkOn('joystick')]).toEqual([false, false]);
  });
  it('the stick zone is the left 40%, in portrait only its lower part', () => {
    expect(inStickZone(300, 20, W, H)).toBe(true);
    expect(inStickZone(320, 200, W, H)).toBe(false);
    expect(inStickZone(50, 200, 360, 780)).toBe(false);
    expect(inStickZone(50, 600, 360, 780)).toBe(true);
  });
  it('the stick and an acting finger work together and never make a pinch', () => {
    const f = new Fingers();
    expect(f.down(1, 100, 250, true, 'joystick', W, H)).toEqual({ role: 'stick', ended: null });
    expect(f.down(2, 600, 200, true, 'joystick', W, H)).toEqual({ role: 'world', ended: null });
    expect(f.spread()).toBe(0);
  });
  it('two fingers outside the stick pinch; the one left over does nothing more', () => {
    const f = new Fingers();
    f.down(1, 100, 250, true, 'joystick', W, H);
    f.down(2, 500, 200, true, 'joystick', W, H);
    expect(f.down(3, 600, 200, true, 'joystick', W, H)).toEqual({ role: 'pinch', ended: 2 });
    expect(f.spread()).toBe(100);
    f.up(3);
    expect(f.move(2, 510, 200)!.role).toBe('spent');
    expect(f.down(4, 700, 200, true, 'joystick', W, H).role).toBe('spent');
    expect(f.move(1, 110, 250)!.role).toBe('stick');
  });
  it('a mouse and Tap mode never make a stick', () => {
    expect(new Fingers().down(1, 100, 250, false, 'both', W, H).role).toBe('world');
    expect(new Fingers().down(1, 100, 250, true, 'tap', W, H).role).toBe('world');
  });
  it('whatever the order, there is at most one stick, and a stick finger never becomes an acting one (property)', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ id: fc.integer({ min: 0, max: 4 }), x: fc.integer({ min: 0, max: W - 1 }), lift: fc.boolean() }), { maxLength: 40 }), (events) => {
        const f = new Fingers();
        const sticks = new Set<number>();
        const down = new Set<number>();
        for (const e of events) {
          if (e.lift) {
            f.up(e.id);
            down.delete(e.id);
            sticks.delete(e.id);
          } else if (!down.has(e.id)) {
            down.add(e.id);
            if (f.down(e.id, e.x, 200, true, 'joystick', W, H).role === 'stick') sticks.add(e.id);
          }
          expect(sticks.size).toBeLessThanOrEqual(1);
          for (const id of sticks) expect(f.move(id, 0, 0)!.role).toBe('stick');
        }
      }),
    );
  });
  it('a held target only changes after the finger itself slid', () => {
    expect(slid({ x: 100, y: 100 }, { x: 105, y: 104 })).toBe(false);
    expect(slid({ x: 100, y: 100 }, { x: 113, y: 100 })).toBe(true);
  });
  it('joystick only: in reach acts, out of reach is "too far" and never walks; tap-to-walk walks only on a floor', () => {
    const r = flat(12, 12);
    const feet = { x: 4, y: 4, z: 4 };
    const near = { x: 6, y: 3, z: 4, n: [0, 1, 0] as const };
    const far = { x: 10, y: 3, z: 4, n: [0, 1, 0] as const };
    const farWall = { ...far, n: [-1, 0, 0] as const };
    expect(tapDoes(r, feet, near, 'fist', false)).toBe('punch');
    expect(tapDoes(r, feet, near, DIRT, false)).toBe('place');
    expect(tapDoes(r, feet, far, 'fist', false)).toBe('far');
    expect(tapDoes(r, feet, near, 'fist', true)).toBe('walk');
    expect(tapDoes(r, feet, far, 'fist', true)).toBe('walk');
    expect(tapDoes(r, feet, farWall, 'fist', true)).toBe('far');
  });
});
