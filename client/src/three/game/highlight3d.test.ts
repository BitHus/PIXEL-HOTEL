// F7 (tester 4 Dec night #1): on the castle square a tavern step's mark stands on YOUR TAVERN'S DOOR (shared squareStart.ts), in the world.
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, createNewPlayer, innDoorSpots, LAND_DOOR_TARGET, onSquareTavernDoor, SQUARE_TAVERN_DOOR_TARGET, squareGuide, squareScene, skipTurnStep, tickGuideV2, GUIDE_V2_NEW, guideV2Current } from '@pixel-hotel/shared';
import { findTarget } from './highlight3d.ts';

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
});
