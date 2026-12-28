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
import { createWalkUp } from './walkUp.ts';

export interface DuckFeedHooks {
  api: GameAPI;
  me: OwnAvatar3d;
  toast: Toast;
  /** The bag changed (hotbar counts). */
  afterChange(): void;
}

/** While a line is out or on its way every tap stays the fishing's own (like pondJoys3d.ts). */
export function addDuckFeeding(place: Place3d & { readonly fishing?: boolean }, h: DuckFeedHooks): void {
  const { tap, leave } = place;
  let hinted = false;
  let throwing = false;
  const walkUp = createWalkUp({ walk: (to) => h.api.walk(to), follow: (path, arrive) => h.me.follow(path, arrive, true) });
  const meCells = (): { x: number; z: number } => ({ x: h.me.pos.x / U, z: h.me.pos.y / U });

  async function throwGrain(): Promise<boolean> {
    const food = await h.api.feedDucks();
    if (!food) return false;
    audio3d.sfx('splash');
    activeParkLife()?.feed(meCells);
    h.toast(`You feed the ducks 1 ${getMaterialType(food).name}.`);
    h.afterChange();
    return true;
  }

  place.tap = (ray: THREE.Raycaster, ground: Point | null): boolean => {
    const duck = place.fishing ? null : (activeParkLife()?.pickDuck(ray) ?? null);
    if (!duck) return tap.call(place, ray, ground);
    if (throwing) return true;
    // The ray is shared by every tap: keep a copy for the fall-through below.
    const again = new THREE.Raycaster(ray.ray.origin.clone(), ray.ray.direction.clone());
    const feed = (): void => {
      if (throwing) return;
      throwing = true;
      void throwGrain()
        .then((fed) => {
          if (fed) return;
          if (hinted) return void tap.call(place, again, ground);
          hinted = true;
          h.toast('The ducks want barley.');
        })
        .finally(() => (throwing = false));
    };
    const at = meCells();
    // Too far to throw: walk to the bank nearest the duck, then throw.
    if (Math.hypot(duck.x - at.x, duck.z - at.z) > DUCK_THROW_REACH) void walkUp.go({ x: duck.x * U, y: duck.z * U }, feed, () => h.toast('You cannot get near the ducks from here.'));
    else {
      walkUp.cancel(); // an earlier tap's walk must not throw again when it arrives
      feed();
    }
    return true;
  };

  place.leave = (): void => {
    leave?.call(place);
    walkUp.cancel();
  };
}
