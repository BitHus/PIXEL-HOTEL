// KERMIS 25 DEC: THE FAIR'S PEOPLE: a living keeper at every stall (the baked box men are gone) and three visitors who stroll from stall to stall.
// They never block you (no nav cells) and cannot be tapped: the stall is. Looks only; the dolls and their clothes are the town's.
import * as THREE from 'three';
import { BUILD_CELL, CARNIVAL, CARNIVAL_BOOTHS, type CarnivalBooth, type Point } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { mergeDollShadows } from '../square/dollShadows3d.ts';
import { cullDolls } from '../square/squareQuadrants.ts';
import { sellerLook } from '../square/townDress3d.ts';
import { KEEPER_AT } from './carnivalTents3d.ts';

const ROLE: Readonly<Record<CarnivalBooth['game'], string>> = { darts: 'greengrocer', mug_tower: 'cooper', bowling: 'farmer', bard_beat: 'bard', claw: 'merchant' };
const VISITORS = ['mason', 'weaver', 'curio'] as const;
const at = (x: number, z: number): Point => ({ x: x * BUILD_CELL, y: z * BUILD_CELL });
/** Where a visitor stops to look, all on open path cells (beside a stall's own standing cell). */
const STOPS: readonly (readonly [number, number])[] = [[7.6, 3.6], [11.6, 3.6], [13.7, 4.4], [17.6, 3.6], [19.6, 3.8], [20.6, 7.4], [11.4, 7.3], [12.6, 10.7], [15, 10.8], [8.4, 10.8]];
/** Stops you can walk between in a straight line. */
const NEXT: readonly (readonly number[])[] = [[1, 6], [0, 2, 6], [1, 3, 6, 7], [2, 4], [3, 5], [4, 6], [0, 1, 2, 5], [2, 8, 9], [7], [7]];

export interface CarnivalFolk {
  group: THREE.Group;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function createCarnivalFolk(): CarnivalFolk {
  const group = new THREE.Group();
  group.name = 'carnival-folk';
  const all: Character[] = [];
  const add = (role: string, p: Point, speed: number, y = 0): Character => {
    const c = new Character(sellerLook(role), p, speed, 300 + all.length, true);
    c.groundY = y;
    c.root.traverse((o) => void (o.castShadow = false));
    group.add(c.root);
    cullDolls(c.root);
    all.push(c);
    return c;
  };
  for (const b of CARNIVAL_BOOTHS) {
    if (!b.open) continue;
    const [x, z, y] = KEEPER_AT[b.game];
    const c = add(ROLE[b.game], at(b.col + x, b.row + z), 0, y);
    c.face(YAW.down);
    c.root.rotation.y = YAW.down;
  }
  const prizes = add('parcels', at(CARNIVAL.prizeBooth.col + 2, CARNIVAL.prizeBooth.row + 1.05), 0);
  prizes.face(YAW.down);
  prizes.root.rotation.y = YAW.down;
  const walkers = VISITORS.map((role, i) => {
    const stop = [2, 5, 8][i]!;
    return { c: add(role, at(...STOPS[stop]!), 38 + i * 5), stop, wait: 2 + i * 3, n: i * 17 };
  });
  const shadows = mergeDollShadows(group, all.map((c) => c.root));
  return {
    group,
    update(dt, t) {
      for (const w of walkers) {
        if (!w.c.walking) {
          w.wait -= dt;
          if (w.wait <= 0) {
            const ways = NEXT[w.stop]!;
            w.stop = ways[Math.floor(hash2(w.n++, w.stop, 9) * ways.length)]!;
            w.wait = 4 + hash2(w.n, w.stop, 5) * 6;
            w.c.walk([at(...STOPS[w.stop]!)], () => w.c.face(w.stop === 5 ? YAW.right : YAW.up));
          }
        }
      }
      for (const c of all) c.update(dt, t);
      shadows.sync();
    },
    dispose() {
      shadows.dispose();
      for (const c of all) c.dispose();
      group.removeFromParent();
    },
  };
}
