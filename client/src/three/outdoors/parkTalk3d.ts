// PARK TALK (19 Dec, town life): a tap on a strolling townsperson in the town park = they turn to you and say one line (shared parkTalk.ts
// parkTapLine: a park line or, every other pick, a TK1 line about you from GameAPI.getTownTalk). Never walks you, never pays. Wraps the
// lakeside place's tap like duckFeed3d.ts: a tap that is not on a stroller goes straight on (fishing, ducks, benches, trees).
import type * as THREE from 'three';
import { parkTapLine, type GameAPI, type Point, type TownTalkFacts } from '@pixel-hotel/shared';
import type { Place3d } from '../game/places3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { activeParkLife } from './parkLife3d.ts';

export interface ParkTalkHooks {
  api: GameAPI;
  me: OwnAvatar3d;
}

export function addParkTalk(place: Place3d, h: ParkTalkHooks): void {
  const { tap } = place;
  let last: string | null = null;
  let n = 0;
  place.tap = (ray: THREE.Raycaster, ground: Point | null): boolean => {
    const folk = activeParkLife()?.pickFolk(ray, h.me.pos) ?? null;
    if (!folk) return tap.call(place, ray, ground);
    const seed = (n++ * 7919) ^ Math.floor(Date.now() / 1000);
    void h.api
      .getTownTalk()
      .catch((): TownTalkFacts | null => null)
      .then((facts) => {
        const line = parkTapLine(facts, seed, last);
        last = line.id;
        folk.say(line.text);
      });
    return true;
  };
}
