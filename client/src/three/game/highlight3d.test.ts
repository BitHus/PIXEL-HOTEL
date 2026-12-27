// F7 (tester 4 Dec night #1): on the castle square a tavern step's mark stands on YOUR TAVERN'S DOOR (shared squareStart.ts), in the world.
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, createNewPlayer, innDoorSpots, LAND_DOOR_TARGET, onMainDoor, onSquareTavernDoor, SQUARE_TAVERN_DOOR_TARGET, squareGuide, squareScene, skipTurnStep, tickGuideV2, GUIDE_V2_NEW, GUIDE_V2_STEPS, guideV2Current } from '@pixel-hotel/shared';
import { cookTarget } from './guideFocus.ts';
import { findTarget, gardenDoorFrame } from './highlight3d.ts';

describe('guide highlight: the tavern door on the square', () => {
  it('a fresh save on the square gets a world mark ON the tavern door (not a HUD button)', () => {
    const sc = squareScene();
    // TURN STEP (13 Dec): away from the tavern (the square) the turn step gives way at once (turnStepLapses), so the pour comes next.
    const step = guideV2Current(skipTurnStep(tickGuideV2(GUIDE_V2_NEW, 'walk').state));
    const g = squareGuide(step, true, false)!;
    expect(g.target).toBe(SQUARE_TAVERN_DOOR_TARGET);
    const spot = findTarget(g.target, { room: sc.room, items: sc.items, avatar: { x: 24, z: 34 }, lastPunched: null, itemTop: () => null });
    expect(spot?.kind).toBe('world');
    if (spot?.kind !== 'world') return;
    expect(spot.box).toBe(false);
    expect(onSquareTavernDoor({ x: spot.x * BUILD_CELL, y: spot.z * BUILD_CELL })).toBe(true);
  });
});

describe('guide highlight: FH-B the garden door to your land', () => {
  it('a land step indoors marks the garden door of a new tavern; no door in the room = no mark', () => {
    const s = createNewPlayer(undefined, 7);
    const room = s.rooms.find((r) => r.kind === 'shop')!;
    const door = innDoorSpots(room).find((d) => d.id === 'tavern_to_garden');
    expect(door).toBeDefined();
    const at = { x: door!.spot.x + door!.spot.w / 4, y: door!.spot.y + door!.spot.h / 2 };
    const ctx = { room, items: [], avatar: { x: 4, z: 8 }, lastPunched: null, itemTop: () => null };
    const spot = findTarget(LAND_DOOR_TARGET, { ...ctx, landDoor: at });
    expect(spot?.kind).toBe('world');
    if (spot?.kind !== 'world') return;
    expect(spot.box).toBe(false);
    expect(spot.x).toBeCloseTo(at.x / BUILD_CELL);
    expect(spot.z).toBeCloseTo(at.y / BUILD_CELL);
    expect(findTarget(LAND_DOOR_TARGET, { ...ctx, landDoor: null })).toBeNull();
    expect(findTarget(LAND_DOOR_TARGET, ctx)).toBeNull();
  });
  it('serve 17 Dec: the garden doorway gets an upright frame on its own wall edge, as wide as the door', () => {
    const s = createNewPlayer(undefined, 7);
    const room = s.rooms.find((r) => r.kind === 'shop')!;
    const door = innDoorSpots(room).find((d) => d.id === 'tavern_to_garden')!;
    const at = { x: door.spot.x + door.spot.w / 4, y: door.spot.y + door.spot.h / 2 };
    const spot = findTarget(LAND_DOOR_TARGET, { room, items: [], avatar: { x: 4, z: 8 }, lastPunched: null, itemTop: () => null, landDoor: at });
    const f = spot?.kind === 'world' ? spot.frame : undefined;
    expect(f).toEqual(gardenDoorFrame(room));
    const west = door.side === 'west';
    expect(f!.w).toBeCloseTo((west ? door.spot.h : door.spot.w) / BUILD_CELL);
    expect(f!.yaw).toBeCloseTo(west ? Math.PI / 2 : 0);
    // The frame stands on the doorway's edge of the doorstep, beside the ring.
    expect(Math.hypot(f!.x - at.x / BUILD_CELL, f!.z - at.y / BUILD_CELL)).toBeLessThan(1.5);
    expect(gardenDoorFrame(s.rooms.find((r) => r.kind === 'hotel')!)).toBeNull();
  });
});

describe('guide highlight: 27 DEC the front door, the last step', () => {
  it('rings the mat of the tavern\'s front door; no mark in another room', () => {
    const s = createNewPlayer(undefined, 7);
    const target = GUIDE_V2_STEPS.find((x) => x.id === 'square')!.target;
    const at = (kind: string) => {
      const room = s.rooms.find((r) => r.kind === kind)!;
      return { room, spot: findTarget(target, { room, items: [], avatar: { x: 4, z: 8 }, lastPunched: null, itemTop: () => null }) };
    };
    const { room, spot } = at('shop');
    expect(spot?.kind === 'world' && onMainDoor(room, { x: spot.x * BUILD_CELL, y: spot.z * BUILD_CELL })).toBe(true);
    expect(at('hotel').spot).toBeNull();
  });
});

describe('guide highlight: follow the batch shown by the countdown', () => {
  const state = createNewPlayer(undefined, 7);
  const room = state.rooms.find((r) => r.kind === 'shop')!;
  const ctx = {
    room, avatar: { x: 4, z: 8 }, lastPunched: null,
    itemTop: (uid: number) => new Vector3(uid, 1, 2),
  };
  const barrel = state.items.find((i) => i.typeId === 'brewing_barrel')!;
  const stove = state.items.find((i) => i.typeId === 'stove')!;
  const hatch = state.items.find((i) => i.typeId === 'serving_hatch')!;
  const collect = GUIDE_V2_STEPS.find((s) => s.id === 'collect_brew')!.target;
  const cook = GUIDE_V2_STEPS.find((s) => s.id === 'cook')!.target;

  it('points to the first brew to finish regardless of barrel or batch order', () => {
    const second = { ...barrel, uid: 201 };
    const brews = [{ barrelUid: barrel.uid, readyAt: 300 }, { barrelUid: second.uid, readyAt: 100 }];
    for (const items of [[barrel, second], [second, barrel]]) {
      for (const batches of [brews, [...brews].reverse()]) {
        expect(findTarget(collect, { ...ctx, items, brews: batches })).toMatchObject({ uid: 201, x: 201 });
      }
    }
  });

  it('skips an idle stove and a removed batch, then follows the collected dish to the hatch', () => {
    const second = { ...stove, uid: 202 };
    const kitchen = { ...ctx, items: [stove, second, hatch], cooks: [{ stoveUid: 999, readyAt: 50 }, { stoveUid: 202, readyAt: 100 }] };
    expect(findTarget(cook, kitchen)).toMatchObject({ uid: 202, x: 202 });
    expect(findTarget(cookTarget('cook', cook, true)!, kitchen)).toMatchObject({ uid: hatch.uid });
  });

  it('keeps the original first station on a tie, before starting, or when all batch data is stale', () => {
    const items = [barrel, { ...barrel, uid: 203 }];
    const tie = [{ barrelUid: 203, readyAt: 100 }, { barrelUid: barrel.uid, readyAt: 100 }];

    for (const brews of [tie, [], [{ barrelUid: 999, readyAt: 1 }]]) {
      expect(findTarget(collect, { ...ctx, items, brews })).toMatchObject({ uid: barrel.uid });
    }
    expect(findTarget(collect, { ...ctx, items: [], brews: tie })).toBeNull();
  });
});
