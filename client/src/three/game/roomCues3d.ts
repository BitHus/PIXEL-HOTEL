// NEAR CUE in the player's own rooms (tavern, kitchen, cellar, suite): every placed piece a tap can use, from the same table as the tap
// forgiveness (tapForgive3d.ts state), so what lights up is exactly what a tap takes. Boxes are measured once per piece and place.
import * as THREE from 'three';
import { getFurnitureType, type FurnitureItem, type InteractKind, type TavernView } from '@pixel-hotel/shared';
import { furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { readyProduct, stationWait } from '../core/cueBubble.ts';
import { personCue } from '../core/cueShapes.ts';
import { cueWord, furnitureAct, type Cue } from '../core/nearCue.ts';
import { placedMarkOf } from '../core/worldMarkStore.ts';
import { markThing } from '../core/worldMarks.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { guestAction, guestPose } from '../tavern/guestPose.ts';
import type { TapForgive3d } from './tapForgive3d.ts';

export interface RoomCuesHooks {
  view: Pick<RoomView3d, 'items' | 'model' | 'room'>;
  forgive: Pick<TapForgive3d, 'state'>;
  tavern(): TavernView | null;
}

/** What matters when you walk past: where you brew, cook, pour and serve from. Seats, lamps, music, the bar and the till only answer a tap. */
const STATIONS: ReadonlySet<InteractKind> = new Set(['stove', 'barrel', 'cask', 'taps', 'pour', 'stash']);

/** The bubble hangs no higher than this: a tall cupboard's picture stays beside the doll, not off the screen. */
const TOP_MAX = 1.9;

export function roomItemWord(item: FurnitureItem, forgive: RoomCuesHooks['forgive']): string | null {
  const state = forgive.state(item);
  const type = getFurnitureType(item.typeId);
  const act = state && furnitureAct(state.kind, type.seats.length > 0, type.use, item.typeId);
  const ready = readyProduct(item.uid);
  return act && cueWord({ act, ...(ready ? { ready } : {}) });
}

export function createRoomCues(h: RoomCuesHooks): () => Cue[] {
  const boxes = new Map<number, { key: string; model: THREE.Object3D; box: THREE.Box3 }>();
  const boxOf = (item: FurnitureItem): THREE.Box3 | null => {
    const model = h.view.model(item.uid);
    if (!model || !model.visible) return null;
    const key = `${item.x},${item.y},${item.facing},${item.roomId}`;
    const old = boxes.get(item.uid);
    if (old?.key === key && old.model === model) return old.box;
    const box = new THREE.Box3().setFromObject(model);
    if (box.isEmpty()) return null;
    boxes.set(item.uid, { key, model, box });
    return box;
  };
  return () => {
    const out: Cue[] = [];
    const tv = h.tavern();
    // With a tray in the hands only the guests matter: their order marks say where to go.
    const carrying = (tv?.tray.length ?? 0) > 0;
    for (const item of h.view.items) {
      const type = getFurnitureType(item.typeId);
      const state = h.forgive.state(item);
      const ready = readyProduct(item.uid);
      const act = state && furnitureAct(state.kind, type.seats.length > 0, type.use, item.typeId);
      if (!state || !act) continue;
      const box = boxOf(item);
      if (!box) continue;
      const [x, z, hw, hd] = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2, (box.max.x - box.min.x) / 2, (box.max.z - box.min.z) / 2];
      // Only the work stations light up, and not when they already carry a mark.
      const quiet = ready === null && (carrying || !STATIONS.has(state.kind)
        || placedMarkOf(markThing('item', item.uid)) !== null);
      const wait = stationWait(item.uid);
      const icon = wait ? wait.icon : act === 'pour' ? materialIconUrl('root_ale') : act === 'brew' || act === 'age' ? furnitureIconUrl('cellar_cask') : undefined;
      // On a table or counter: the ring lies on that top.
      const y = item.onItemUid === null || box.min.y < 0.2 ? 0 : box.min.y;
      out.push({ id: `item:${item.uid}`, x, z, y, hw, hd, top: Math.min(TOP_MAX, box.max.y) - y + 0.05, act, ...(icon ? { icon } : {}), ...(ready ? { ready } : {}), ...(wait ? { note: wait.time } : {}), quiet, reach: 1.2 });
    }
    if (!tv) return out;
    for (const g of tv.guests) {
      const act = guestAction(tv, g);
      if (!act) continue;
      const pose = guestPose(g);
      if (pose.kind !== 'walk') out.push(personCue(`guest:${g.id}`, pose.at, act, { quiet: true }));
    }
    return out;
  };
}
