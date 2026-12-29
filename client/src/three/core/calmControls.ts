import type { SaveStorage } from '../../api/saveStorage.ts';
import { CALM_TAP, DEFAULT_TAP } from './mouseFeel.ts';
import type { FishPhase } from '@pixel-hotel/shared';

const KEY = 'calmControls';
let enabled = false;

export function calmControls(): boolean {
  return enabled;
}

export function tapLimits(pointerType: string) {
  return enabled && pointerType === 'touch' ? CALM_TAP : DEFAULT_TAP;
}

export function loadCalmControls(storage: SaveStorage): void {
  enabled = storage.get(KEY) === '1';
}

export function toggleCalmControls(storage: SaveStorage): void {
  enabled = !enabled;
  storage.set(KEY, enabled ? '1' : '0');
}

/** Give the player twice as long to react to the dip. Waiting and reeling keep real time. */
export function fishingElapsed(phase: FishPhase, dtMs: number): number {
  return enabled && phase === 'bite' ? dtMs / 2 : dtMs;
}
