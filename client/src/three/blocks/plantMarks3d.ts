// FV1 GROW RING, the drawing: a second small WorldMarks3d layer (the tavern station timer's own component) that shows the plant rings of
// growRing.ts. Used by the room plants (blockPlay3d) and the land plants (realm3d). Decorative: it never joins the tap-forgiveness list.
// A watchdog clears the layer when no frame came for a moment (the realm or a run took over the screen), so no ring lingers.
import * as THREE from 'three';
import { WorldMarks3d, type MarkSpot } from '../core/worldMarks3d.ts';
import { audio3d } from '../audio/audio3d.ts';
import { growMarks, ripened, type GrowSpot } from './growRing.ts';

const STALE_MS = 300;

export interface PlantMarks3d {
  /** Draw the rings for these plants now (`me` = the avatar in world units, `now` = the API clock). */
  frame(spots: readonly GrowSpot[], me: { x: number; z: number }, now: number, calm?: boolean): void;
  clear(): void;
}

export function createPlantMarks3d(ui: HTMLElement, toScreen: (p: THREE.Vector3) => { x: number; y: number }, size: () => { w: number; h: number }): PlantMarks3d {
  const marks = new WorldMarks3d(ui, toScreen, false);
  const v = new THREE.Vector3();
  let growing = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    growing = new Set();
    marks.frame([], 1, 1);
  };
  return {
    frame(spots, me, now, calm = false) {
      const { w, h } = size();
      const all = growMarks(spots, me, now);
      const list = calm ? growMarks(spots, me, now, 32, true) : all;
      const r = ripened(growing, all); // the calm beds still chime
      growing = r.growing;
      if (r.ripe.length > 0) audio3d.ripe(); // FV18 one quiet chime
      const out: MarkSpot[] = list.map((g) => ({ mark: g.mark, top: v.clone().set(g.top.x, g.top.y, g.top.z), distPx: g.distPx }));
      marks.frame(out, w, h);
      if (timer !== null) clearTimeout(timer);
      timer = out.length > 0 ? setTimeout(clear, STALE_MS) : null;
    },
    clear,
  };
}
