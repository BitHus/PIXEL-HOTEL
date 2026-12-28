import { Vector3 } from 'three';
import type { MachineState } from '@pixel-hotel/shared';
import { reducedMotion, type Particles3d, type Preset } from '../core/particles3d.ts';
import { BREW_AIR, BREW_MUG } from '../models/stations.ts';
import type { RoomView3d } from '../room/roomView.ts';

/** The rim of a ready mug on the tub's step stool. */
export const MUG_RIM = [BREW_MUG[0] - 0.02, BREW_MUG[1] + 0.255, BREW_MUG[2] + 0.02] as const;

/** One puff at the rim of the sample mug, only on a successful collection. */
export function brewFoam(room: Pick<RoomView3d, 'items' | 'model'>, roomId: number, uid: number, pool?: Pick<Particles3d, 'burst'>): void {
  if (!pool || reducedMotion()) return;
  if (!room.items.some(i => i.uid === uid && i.roomId === roomId && i.typeId === 'brewing_barrel')) return;
  const barrel = room.model(uid);
  if (!barrel?.visible) return;
  const p = barrel.localToWorld(new Vector3(...MUG_RIM));
  pool.burst('foam', p.x, p.y, p.z, 7, [1, 0.78, 0.44]);
}

// Cool pinpoints from the airlock on the shut tub, distinct from the soft white steam on the stove.
const BUBBLE: Preset = {
  count: 3.5, life: [0.55, 0.8], speed: [0.04, 0.13], rise: [0.45, 0.65],
  gravity: -0.15, size: [0.06, 0.09], color: [0.42, 0.95, 1], spread: 0.035,
};

/** A knock on a barrel at work (28 Dec): the airlock answers with a handful of bubbles at once. */
export function brewKnock(room: Pick<RoomView3d, 'model'>, uid: number, pool?: Pick<Particles3d, 'one'>): void {
  const barrel = room.model(uid);
  if (!pool || !barrel?.visible || reducedMotion()) return;
  const p = barrel.localToWorld(new Vector3(...BREW_AIR));
  for (let i = 0; i < 9; i++) pool.one(BUBBLE, p.x, p.y, p.z);
}

/** One shared clock staggers neighbouring vats and limits the whole room to eight bubbles a second. */
export class BrewBubbles {
  private readonly vents: Vector3[] = [];
  private next = 0;
  private fraction = 0;

  clear(): void {
    this.vents.length = 0;
    this.next = 0;
    this.fraction = 0;
  }

  sync(room: Pick<RoomView3d, 'items' | 'model'>, roomId: number, states: ReadonlyMap<number, MachineState>): void {
    if (reducedMotion()) return this.clear();
    let count = 0;
    for (const item of room.items) {
      if (item.roomId !== roomId || item.typeId !== 'brewing_barrel' || states.get(item.uid) !== 'cooking') continue;
      const barrel = room.model(item.uid);
      if (!barrel) continue;
      const vent = this.vents[count++] ??= new Vector3();
      barrel.localToWorld(vent.set(...BREW_AIR));
    }
    if (!count) return this.clear();
    this.vents.length = count;
  }

  emit(pool: Pick<Particles3d, 'effects' | 'one'>, dt: number): void {
    const n = this.vents.length;
    if (!n) return;
    const rate = Math.min(8, n * BUBBLE.count) * (pool.effects === 'light' ? 0.5 : 1);
    this.fraction += rate * Math.min(dt, 0.1);
    if (this.fraction < 1) return;
    this.fraction--;
    const vent = this.vents[this.next++ % n]!;
    pool.one(BUBBLE, vent.x, vent.y, vent.z);
  }
}
