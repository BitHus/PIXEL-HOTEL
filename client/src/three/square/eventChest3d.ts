// THE EVENT CHEST on the castle square (rule: shared events/midwinterChest.ts): the surprise ladder's gold chest beside the Midwinter stall, once
// your three tasks are done. One object, no bubble: the chest's own glint, the ring and the hand button when you stand by it. One tap = the
// doll walks up and opens it with the shared opening and card (fx/surpriseOpen3d.ts).
import * as THREE from 'three';
import { BUILD_CELL, festivalStallRect, getSurpriseSource, SQUARE_FESTIVALS, STALL_D, type GameAPI, type Point } from '@pixel-hotel/shared';
import { type Cue } from '../core/nearCue.ts';
import { thingCue } from '../core/cueShapes.ts';
import { type Carrier3d, createCarrier3d } from '../fx/surpriseCarrier3d.ts';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';
import { reducedMotion, U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';

export interface EventChestHooks {
  api: GameAPI;
  me: OwnAvatar3d;
  walkThen(to: Point, then: (() => void) | null, valid?: () => boolean): void;
  open(r: OpenRequest): void;
  bagChanged(): void;
}

const booth = SQUARE_FESTIVALS.find((f) => f.stall?.event === 'midwinter')!.stall!;
const stall = festivalStallRect(booth);
/** Beside the booth's left end, on the front row (px, the middle of a cell). It stays there when the booth is gone. */
export const EVENT_CHEST_AT: Point = { x: stall.x - BUILD_CELL / 2, y: stall.y + STALL_D * BUILD_CELL - BUILD_CELL / 2 };
/** Where you stand to open it. */
export const EVENT_CHEST_FRONT: Point = { x: EVENT_CHEST_AT.x, y: EVENT_CHEST_AT.y + BUILD_CELL };

/** The opened chest is gone from the spot by then. */
const NEXT_MS = 4000;

export function createEventChest3d(h: EventChestHooks) {
  let carrier: Carrier3d | null = null;
  let visit = 0;
  let busy = false;
  let home: THREE.Object3D | null = null;
  const src = getSurpriseSource('event_chest');
  const tier = src.fixedTier!;
  const [x, z] = [EVENT_CHEST_AT.x / U, EVENT_CHEST_AT.y / U];
  /** A little wider than the chest: 44 px on a phone. */
  const box = new THREE.Box3(new THREE.Vector3(x - 0.55, 0, z - 0.5), new THREE.Vector3(x + 0.55, 0.9, z + 0.5));
  const hitAt = new THREE.Vector3();

  const clear = (): void => {
    carrier?.dispose();
    carrier = null;
  };
  /** Puts the chest down while one waits for you. */
  const lay = async (now: number): Promise<void> => {
    const v = await h.api.getMidwinter().catch(() => null);
    if (now !== visit || carrier || !home || v?.chest !== 'waits') return;
    carrier = createCarrier3d(src.carrier, tier);
    carrier.root.position.set(x, 0, z);
    home.add(carrier.root);
  };
  const open = async (): Promise<void> => {
    if (busy || !carrier) return;
    busy = true;
    const now = visit;
    try {
      h.me.c.face(Math.atan2(x - h.me.c.root.position.x, z - h.me.c.root.position.z));
      const got = await h.api.openMidwinterChest();
      if (now === visit) clear();
      if (!got) return;
      h.me.c.gesture('cheer', 900);
      h.open({
        mode: src.mode, tier: got.tier, carrier: src.carrier, theme: src.theme, loot: got.loot, first: got.first, odds: null,
        had: { seen: (id) => got.seenBefore.includes(id), owned: (id) => got.ownedBefore.includes(id) },
        owned: new Set(got.ownedBefore), at: { x, y: 0, z }, here: () => now === visit,
      });
      h.bagChanged();
      setTimeout(() => void (now === visit && lay(now)), NEXT_MS); // an earlier year's chest and this year's can both wait
    } finally {
      busy = false;
    }
  };
  const pick = (ray: THREE.Raycaster): boolean => carrier !== null && ray.ray.intersectBox(box, hitAt) !== null;

  return {
    async enter(parent: THREE.Object3D): Promise<void> {
      visit++;
      clear();
      home = parent;
      await lay(visit);
    },
    leave(): void {
      visit++;
      clear();
      home = null;
    },
    pick,
    tap(ray: THREE.Raycaster): boolean {
      if (!pick(ray)) return false;
      const now = visit;
      h.walkThen(EVENT_CHEST_FRONT, () => void (now === visit && open()));
      return true;
    },
    /** The ring and the hand button, no bubble (owner: one calm object). */
    cues: (): Cue[] => (carrier ? [thingCue('event-chest', x, z, 0.5, 0.6, 'open', { mute: true })] : []),
    update(now: number): void {
      carrier?.lie(now, reducedMotion());
    },
    get waiting(): boolean {
      return carrier !== null;
    },
  };
}
