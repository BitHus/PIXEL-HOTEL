import type { Object3D } from 'three';
import type { RealmCell } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { blockLook } from '../blocks/blockLooks.ts';
import { Ghost3d } from '../blocks/ghost3d.ts';
import { hex } from '../kit.ts';
import { gardenPosts, remainingPosts, type BuildSite } from './crossNext.ts';

/** Pinning sometimes leaves a tool in the hand. Wait until the player actually takes the blocks. */
export function crossPosts3d(parent: Object3D, site: () => BuildSite | null, toast: Toast) {
  const ghosts: Ghost3d[] = [];
  let pending: string | null = null;
  let plan: { item: string; cells: RealmCell[] } | null = null;
  let trip = 0;
  function clear() {
    trip++;
    pending = null;
    plan = null;
    for (const ghost of ghosts) ghost.hide();
  }
  return {
    clear,
    offer(item: string) {
      clear();
      pending = item;
    },
    update() {
      if (!pending && !plan) return;
      const current = site();
      if (!current) return clear();
      if (pending && current.tool === pending) {
        const item = pending, token = trip;
        pending = null;
        const show = (): void => {
          const here = site();
          if (token !== trip || here?.tool !== item) return;
          const cells = gardenPosts(here);
          if (!cells) return toast('Move to flat, open ground.', { label: 'Try here', run: show });
          plan = { item, cells };
          toast('Tap the ground under each dotted block.');
        };
        toast('Build a garden entrance?', { label: 'Show posts', keepDuringDoubleTap: true, run: show });
      }
      if (!plan) return;
      const left = remainingPosts(current, plan.item, plan.cells);
      if (!left.length) return clear();
      const color = hex(blockLook(plan.item).base);
      plan.cells.forEach((c, i) => {
        const ghost = ghosts[i] ??= new Ghost3d(parent);
        if (!left.includes(c)) return ghost.hide();
        ghost.show({
          kind: 'box', mode: 'place', color, near: false, sx: 0.96, sy: 0.96,
          x: c.x + 0.5, y: c.y + 0.5, z: c.z + 0.5,
        });
      });
    },
  };
}
