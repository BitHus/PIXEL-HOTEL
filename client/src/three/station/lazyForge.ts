import type { OrthographicCamera } from 'three';
import type { Forge3dHooks, setupForge3d } from './forge3d.ts';
import { PLACE_LOAD_FAILED } from '../core/lazyPart.ts';

/** The scene constructor loads the hearth. Keep the whole station out of the first room, including shader warm-up. */
export function lazyForge(h: Forge3dHooks, toast: (message: string) => void) {
  let forge: ReturnType<typeof setupForge3d> | undefined;
  let opening = false;
  return {
    get scene() { return forge?.scene; },
    get off() { return forge?.off ?? []; },
    tick(now: number) { forge?.tick(now); },
    eye(from: OrthographicCamera) { return forge?.eye(from) ?? null; },
    async open(): Promise<void> {
      if (opening) return;
      opening = true;
      const panel = h.panels.open;
      try {
        if (!forge) {
          const code = await import('./forge3d.ts').catch(() => null);
          // A slow download must never pull the player back from a different panel or place.
          if (!h.here() || h.panels.open !== panel) return;
          if (!code) return toast(PLACE_LOAD_FAILED);
          forge = code.setupForge3d(h);
        }
        await forge.open();
      } finally {
        opening = false;
      }
    },
  };
}
