// L2e S3 THE BIG CATCH, wiring (main.ts calls setupBigCatch3d once; flag BIG_CATCH_ENABLED / ?bigcatch=1, both OFF by default).
// - the card (bigCatch3d.ts) shows while the player is in the park (the lakeside room, no run) and hides on leaving;
// - update() every frame (its own poll clock); the Old One (oldOne3d.ts) follows its phase and shared pull in the park pond;
// - the square's Today board gets { bigCatch } through bigCatchToday() (places3d merges it with the online extras).
// Off (flag off) = nothing is made: no card, no model, no polling, no extras.
import type * as THREE from 'three';
import type { BigCatchView, GameAPI, TodayExtras } from '@pixel-hotel/shared';
import { createCloudApi } from '../../api/cloudApi.ts';
import { bigCatchOn } from '../../api/bigCatchApi.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { onlineConfig } from '../online/onlineConfig.ts';
import { createBigCatch3d, type BigCatch3d } from './bigCatch3d.ts';
import { createOldOne3d, type OldOne3d } from './oldOne3d.ts';

let live: BigCatch3d | null = null;

/** The square Today board's big catch line (empty while off or unknown). */
export const bigCatchToday = (): TodayExtras => {
  const x = live?.extras() ?? null;
  return x ? { bigCatch: x } : {};
};

export interface BigCatchWireDeps {
  api: Pick<GameAPI, 'getBigCatch' | 'bigCatchReel' | 'claimBigCatch'>;
  ui: HTMLElement;
  scene: THREE.Object3D;
  env: Record<string, string>;
  /** The 3D page's storage (the cloud session lives there, as for online). */
  storage: SaveStorage;
  toast(text: string): void;
  /** In the park now (the lakeside room shown, no run on). */
  inPark(): boolean;
  /** Foam at a water point (the particle kit). */
  splash(x: number, y: number, z: number, n: number): void;
  sound?(): void;
}

export interface BigCatchWire {
  /** Per frame (performance.now() ms). */
  tick(now: number): void;
  readonly card: BigCatch3d;
  readonly oldOne: OldOne3d;
  /** e2e: draw a view (look only). */
  preview(v: BigCatchView | null): void;
}

export function setupBigCatch3d(d: BigCatchWireDeps): BigCatchWire | null {
  if (!bigCatchOn()) return null;
  const cfg = onlineConfig(d.env);
  const card = createBigCatch3d({ ui: d.ui, api: d.api, cloud: cfg ? createCloudApi({ baseUrl: cfg.baseUrl }, d.storage) : null, toast: d.toast });
  const oldOne = createOldOne3d({ scene: d.scene, splash: d.splash, ...(d.sound ? { sound: d.sound } : {}) });
  live = card;
  let shown = false;
  let last = -1;
  return {
    card,
    oldOne,
    preview: (v) => card.preview(v),
    tick(now) {
      const dt = last < 0 ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      const park = d.inPark();
      if (park !== shown) {
        shown = park;
        if (park) card.show();
        else card.hide();
      }
      card.update();
      oldOne.update(dt, now / 1000, { inPark: park, phase: card.phase(), pull: card.pull(), reduced: prefersReducedMotion() });
    },
  };
}
