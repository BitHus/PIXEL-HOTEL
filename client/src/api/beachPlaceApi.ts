// LocalGameAPI helpers: SOUTH BEACH as a place (shared/src/southBeach.ts). A data place like the woodland: the saved room stays the one the
// player left. Finds, secrets and swaps go through craft('beach:...') with the scene's gate (beachGate.ts); only the line in the sea is here.
// The sea fishes like the river: the lake's rules, no gems, no streak, no chest, no big catch meter.
import { beachWaterAt, SOUTH_BEACH_CAST_PX, type FishBait, type FishSession, type Point } from '@pixel-hotel/shared';
import { takeLineIn } from './fishLine.ts';
import type { LocalGameAPI } from './localGameAPI.ts';
import { castWild } from './woodsApi.ts';

export const beachPlaceApi = {
  async beachVisit(h: LocalGameAPI, inside: boolean): Promise<void> {
    if (h.inBeach !== inside) takeLineIn(h);
    h.inBeach = inside;
  },

  async beachFish(h: LocalGameAPI, target: Point, from: Point, bait?: FishBait): Promise<FishSession | null> {
    return h.inBeach ? castWild(h, target, from, beachWaterAt, SOUTH_BEACH_CAST_PX, bait) : null;
  },
};
