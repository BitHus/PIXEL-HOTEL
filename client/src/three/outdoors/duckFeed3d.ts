// JOYS D5 (IDEAS-14DEC G1): a tap on a park duck throws one handful of grain from the bag (GameAPI.feedDucks, shared ducks.ts); the
// ducks swim up and follow you along the bank (parkLife3d.ts). Wraps the lakeside place's tap (like townSound3d wraps the square), so
// fishing stays as it is: a tap that is not on a duck goes straight on, and with no grain the second duck tap casts like before.
import * as THREE from 'three';
import { getMaterialType, type GameAPI, type Point } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { Place3d } from '../game/places3d.ts';
import { U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { DUCK_THROW_REACH } from './parkLife.ts';
import { activeParkLife } from './parkLife3d.ts';

export interface DuckFeedHooks {
  api: GameAPI;
  me: OwnAvatar3d;
  toast: Toast;
  /** The bag changed (hotbar counts). */
  afterChange(): void;
}

export function addDuckFeeding(place: Place3d, h: DuckFeedHooks): void {
  const { tap } = place;
  let hinted = false;
  let busy = false;
  const meCells = (): { x: number; z: number } => ({ x: h.me.pos.x / U, z: h.me.pos.y / U });

  async function throwGrain(): Promise<boolean> {
    const food = await h.api.feedDucks();
    if (!food) return false;
    audio3d.sfx('splash');
    activeParkLife()?.feed(meCells);
    h.toast(`You throw the ducks a handful: 1 ${getMaterialType(food).name}.`);
    h.afterChange();
    return true;
  }

  place.tap = (ray: THREE.Raycaster, ground: Point | null): boolean => {
    const duck = activeParkLife()?.pickDuck(ray) ?? null;
    if (!duck) return tap.call(place, ray, ground);
    if (busy) return true;
    // The ray is shared by every tap: keep a copy for the fall-through below.
    const again = new THREE.Raycaster(ray.ray.origin.clone(), ray.ray.direction.clone());
    busy = true;
    void (async () => {
      const at = meCells();
      if (Math.hypot(duck.x - at.x, duck.z - at.z) > DUCK_THROW_REACH) {
        // Too far to throw: walk to the bank nearest the duck, then throw.
        const path = await h.api.walk({ x: duck.x * U, y: duck.z * U });
        if (path) await new Promise<void>((done) => h.me.follow(path, () => done(), true));
      }
      if (await throwGrain()) return;
      if (hinted) return void tap.call(place, again, ground);
      hinted = true;
      h.toast('The ducks look up, hopeful. Bring them some barley.');
    })().finally(() => (busy = false));
    return true;
  };
}
