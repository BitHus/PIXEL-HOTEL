// A PLACE WITH MANY SHADERS OPENS WITHOUT HOLDING THE GAME STILL (25 Dec 2026, the park: one frame waited 1.7 s on the graphics driver). While the
// dusk cover is on, the world is not drawn; its new shaders link beside the game (three.js compileAsync) and then the first frame is drawn.
import type * as THREE from 'three';
import { setWorldCovered } from '../drawn/cover.ts';
import { activeQuality } from './qualityStage3d.ts';
import { PLACE_READY_MAX_MS, withTimeout } from './placeBeat.ts';

/** How a run comes in (game/runs3d.ts arrive): `build` the place unseen, then `show` its HUD. */
export type RunArrive = (scene: THREE.Scene, camera: () => THREE.Camera, build: () => void, show: () => void) => Promise<void>;

export async function unseenSwap<T>(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: () => THREE.Camera, swap: () => Promise<T>): Promise<T> {
  setWorldCovered('swap', true);
  try {
    const r = await swap();
    await activeQuality()?.applyFound(); // another number of lamps makes every shader anew: now, unseen
    // One frame of the new place first: it sets the camera, the lights and what is in sight.
    await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    await withTimeout(renderer.compileAsync(scene, camera()).then(() => undefined), PLACE_READY_MAX_MS, undefined);
    return r;
  } finally {
    setWorldCovered('swap', false);
  }
}
