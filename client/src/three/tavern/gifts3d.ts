// V8 THE THANKS POUCH AND THE EVENING CHEST in the tavern (3D). Rules and places: shared tavernGifts.ts + tavernGiftSpots.ts (TavernView.gifts, at
// most one of each). Here: the closed container lies on its table or on the floor (the surprise ladder's own models), one tap sends the doll there
// and opens it with the shared opening and card (fx/surpriseOpen3d.ts). The picture over it is the near cue's bubble (core/nearCue.ts `ready`).
import * as THREE from 'three';
import { bandOdds, getSurpriseSource, type FurnitureItem, type GameAPI, type TavernGiftView } from '@pixel-hotel/shared';
import { type IconName, pixelIconUrl } from '../../ui/pixelIcons.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { BUBBLE_TAIL, bubblePx } from '../core/cueBubble.ts';
import type { Cue } from '../core/nearCue.ts';
import { type Carrier3d, createCarrier3d } from '../fx/surpriseCarrier3d.ts';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';
import { reducedMotion, U } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Gifts3dHooks {
  api: GameAPI;
  store: TavernStore;
  scene: THREE.Scene;
  me: OwnAvatar3d;
  toast: Toast;
  items(): readonly FurnitureItem[];
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** The shared opening (main.ts). */
  open(r: OpenRequest): void;
  bagChanged(): void;
}

/** A tap counts within this many CSS px of the thing or of its bubble (44 px across and a little). */
const TAP_PX = 24;
/** The doll opens it from this near (cells). */
const REACH = 1.6;
/** Half of the ring and the height of the bubble's tail (cells). */
const RING = { pouch: 0.3, chest: 0.5 } as const;
const DROP_MS = 420;
/** So close to a waiting guest the bubble steps back (cells). */
const ORDER_NEAR = 2.5;

export const giftTop = (g: Pick<TavernGiftView, 'onUid'>, items: readonly FurnitureItem[]): number => {
  const under = g.onUid === null ? undefined : items.find((i) => i.uid === g.onUid);
  return under ? (SURFACE_Y[under.typeId] ?? SURFACE_Y.table ?? 0.82) : 0;
};

export function setupGifts3d(h: Gifts3dHooks) {
  interface Lying { gift: TavernGiftView; key: string; carrier: Carrier3d; y: number; since: number }
  const shown = new Map<number, Lying>();
  /** Being opened: gone from the table at once, no second call. */
  const busy = new Set<number>();
  let on = true;
  let first = true;
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();

  const drop = (id: number): void => {
    shown.get(id)?.carrier.dispose();
    shown.delete(id);
  };
  const sync = (): void => {
    const want = (h.store.view.gifts ?? []).filter((g) => !busy.has(g.id));
    for (const id of [...shown.keys()]) if (!want.some((g) => g.id === id)) drop(id);
    for (const gift of want) {
      const y = giftTop(gift, h.items());
      const key = `${gift.x},${gift.y},${y}`;
      const old = shown.get(gift.id);
      if (old?.key === key) continue;
      drop(gift.id);
      const carrier = createCarrier3d(getSurpriseSource(gift.source).carrier, gift.tier);
      carrier.root.position.set(gift.x / U, y, gift.y / U);
      carrier.root.visible = on;
      h.scene.add(carrier.root);
      // One that lay there when the page opened, or that moved with its table, does not drop in again.
      shown.set(gift.id, { gift, key, carrier, y, since: old || first ? -Infinity : performance.now() });
    }
    first = false;
  };
  h.store.onChange(sync);
  sync();

  const near = (l: Lying): boolean => Math.hypot(h.me.pos.x - l.gift.x, h.me.pos.y - l.gift.y) <= REACH * U;
  /** Standing on the chest's own spot: step aside first. */
  const onIt = (l: Lying): boolean => l.gift.onUid === null && Math.hypot(h.me.pos.x - l.gift.x, h.me.pos.y - l.gift.y) < 0.6 * U;
  const open = async (l: Lying): Promise<void> => {
    const { gift } = l;
    if (busy.has(gift.id)) return;
    busy.add(gift.id);
    try {
      h.me.c.face(Math.atan2(gift.x / U - h.me.c.root.position.x, gift.y / U - h.me.c.root.position.z));
      const got = await h.api.openTavernGift(gift.id);
      if (got) {
        const src = getSurpriseSource(got.source);
        h.me.c.gesture('cheer', 900);
        drop(gift.id);
        h.open({
          mode: src.mode, tier: got.tier, carrier: src.carrier, theme: src.theme, loot: got.loot, first: got.first,
          odds: src.tiers ? bandOdds(src) : null,
          had: { seen: (id) => got.seenBefore.includes(id), owned: (id) => got.ownedBefore.includes(id) },
          owned: new Set(got.ownedBefore),
          at: { x: gift.x / U, y: l.y, z: gift.y / U },
          here: () => on,
        });
        h.bagChanged();
      }
      await h.store.refresh();
    } finally {
      busy.delete(gift.id);
      sync();
    }
  };

  /** The gift under the finger: the thing itself or its bubble. */
  const hit = (ray: THREE.Ray): Lying | null => {
    if (!on || shown.size === 0) return null;
    const at = h.toScreen(ray.at(1, v));
    let best: Lying | null = null;
    let bestD = TAP_PX;
    for (const l of shown.values()) {
      const { x, z } = l.carrier.root.position;
      const mid = h.toScreen(w.set(x, l.y + l.carrier.mouth / 2, z));
      const top = h.toScreen(w.set(x, l.y + topOf(l), z));
      const d = Math.min(Math.hypot(at.x - mid.x, at.y - mid.y), Math.hypot(at.x - top.x, at.y - (top.y - BUBBLE_TAIL - bubblePx() / 2)));
      if (d <= bestD) [best, bestD] = [l, d];
    }
    return best;
  };
  const topOf = (l: Lying): number => l.carrier.mouth + 0.3;

  return {
    setVisible(v2: boolean): void {
      on = v2;
      for (const l of shown.values()) l.carrier.root.visible = on;
    },
    itemsMoved: sync,
    /** The ray is on a gift (the tap must not snap to the chair beside it). */
    claims: (ray: THREE.Ray): boolean => hit(ray) !== null,
    /** A tap on a gift: the doll walks there and opens it. False = no gift there. */
    tap(ray: THREE.Ray): boolean {
      const l = hit(ray);
      if (!l) return false;
      if (near(l) && !h.me.c.walking && !onIt(l)) void open(l);
      else void h.api.walk(l.gift.stand).then((path) => path && h.me.follow(path, () => void (shown.get(l.gift.id) && open(shown.get(l.gift.id)!)), true));
      return true;
    },
    onEvent(e: { t: string; source?: string }): void {
      if (e.t !== 'gift') return;
      // The evening chest is told on the night card; one text at a time.
      if (e.source === 'tavern_pouch') {
        audio3d.sfx('collect');
        h.toast('Happy guests left you a thanks pouch. Open it at the table.');
      }
      void h.store.refresh();
    },
    /** NEAR CUE: a bubble with the container's picture, also from afar. */
    cues(): Cue[] {
      if (!on) return [];
      // Beside a guest who waits for an order only their mark shows (one thing at a time).
      const orders = h.store.view.guests.filter((g) => g.phase === 'order');
      return [...shown.values()].filter((l) => !orders.some((g) => Math.hypot(g.x - l.gift.x, g.y - l.gift.y) < ORDER_NEAR * U)).map((l) => {
        const carrier = getSurpriseSource(l.gift.source).carrier === 'chest' ? 'chest' : 'pouch';
        const r = RING[carrier];
        return {
          id: `gift:${l.gift.id}`, x: l.gift.x / U, z: l.gift.y / U, y: l.y, hw: r, hd: r, top: topOf(l), act: 'open',
          ready: pixelIconUrl(`surprise_${carrier}_${l.gift.tier}` as IconName), quiet: h.store.view.tray.length > 0, reach: 1.2,
        };
      });
    },
    update(now: number): void {
      if (!on) return;
      const still = reducedMotion();
      for (const l of shown.values()) {
        l.carrier.lie(now, still);
        // It drops the last bit onto the table.
        const k = still ? 1 : Math.min(1, (now - l.since) / DROP_MS);
        l.carrier.root.position.y = l.y + 0.5 * (1 - k * k);
      }
    },
    /** What lies there now (e2e looks). */
    get list(): readonly TavernGiftView[] {
      return [...shown.values()].map((l) => l.gift);
    },
  };
}
