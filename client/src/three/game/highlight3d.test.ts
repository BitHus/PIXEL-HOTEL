// F7 (tester 4 Dec night #1): on the castle square a tavern step's mark stands on YOUR TAVERN'S DOOR (shared squareStart.ts), in the world.
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, onSquareTavernDoor, SQUARE_TAVERN_DOOR_TARGET, squareGuide, squareScene, skipTurnStep, tickGuideV2, GUIDE_V2_NEW, guideV2Current } from '@pixel-hotel/shared';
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
