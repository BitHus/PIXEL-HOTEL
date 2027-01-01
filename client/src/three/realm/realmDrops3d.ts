// REALM DROPS (B1 S3/S4; game/roomDrops3d.ts for the realm): the realm's ground drops. About every SHOP_TICK_MS it asks the GameAPI to
// step them (realmDropsStep: the pop, the magnet, pickups into the bag within REALM_DROP_LEVELS, life end) and draws what comes back:
// the mine's drop model on a rank glow ring, lying on its level (RealmDrop.lvl), the pop arc, a bob at rest, and the FLY-IN to the
// avatar on pickup. Draws only.
import { firstHint } from '../core/hintOnce.ts';
import * as THREE from 'three';
import { fullBagHint, gardenSupper } from './gardenSupper.ts';
import { getFurnitureType, LANDMARKS, SHOP_TICK_MS, type GameAPI, type CropType, type RealmDrop, type RealmDropsView } from '@pixel-hotel/shared';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { harvestGems } from '../fx/harvestGems.ts';
import { moneyFly } from '../fx/moneyFly3d.ts';
import { audio3d } from '../audio/audio3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { GemLayer } from '../fx/gems3d.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { createLanternHunt3d } from './lanternHunt3d.ts';
import { crossNext, type BuildSite } from './crossNext.ts';
import { crossPosts3d } from './crossPosts3d.ts';

import { groundDrops } from '../fx/groundDrops3d.ts';

const BAG_FULL_GAP_MS = 4000;

export interface RealmDrops3dHooks {
  api: GameAPI;
  parent: THREE.Object3D;
  toast: Toast;
  popups: GainPopups;
  /** The avatar's feet (world units): the fly-in target. */
  avatar(): { x: number; y: number; z: number };
  /** Something went into the bag (hotbar counts). */
  bagChanged(): void;
  pinHarvest(id: string): Promise<void>;
  buildSite(): BuildSite | null;
  wildDirt?(): void;
  stoneFound?(): void;
  harvestTrip?(crop: CropType, line: string): void;
  onLand(): boolean;
  grass(change: NonNullable<RealmDropsView['grass']>): Promise<void>;
  gemHead(): { x: number; y: number };
  /** BIG-LAND-4 THE MUSHROOM RING: every drops step says whether the avatar stands in it (null = not) and the gift it left, if any. */
  ring?(v: RealmDropsView['ring'] | null): void;
}

export function setupRealmDrops3d(h: RealmDrops3dHooks) {
  const group = new THREE.Group();
  group.name = 'realmDrops';
  h.parent.add(group);
  /** The collect pop (instanced, pooled particles; fx/gems3d.ts). */
  const fx = new GemLayer(group, 48);
  const gem = fx.gem.bind(fx);
  // G4 GEM FLIGHT CLARIFIED: the harvest gem reaches the avatar and vanishes; the pill turns the stone and counts up (no flight to the HUD).
  const collect = (amount: number) => {
    audio3d.gemPickup(amount);
    moneyFly().arrive(amount);
  };
  const spot = fx.spot.bind(fx);
  const ground = groundDrops(group, { particles: fx });
  const hunt = createLanternHunt3d(group, h.avatar); // DC15
  let drops: RealmDrop[] = [];
  let wait = 0;
  let busy = false;
  let lastFull = -Infinity;
  let lastStep = performance.now();
  /** How many drops flew into the bag (e2e). */
  let picked = 0;
  const offered = new Set<string>();
  const posts = crossPosts3d(group, h.buildSite, h.toast);

  const take = async (v: RealmDropsView): Promise<void> => {
    drops = v.drops;
    picked += v.picked.length;
    if (v.gains.length > 0) h.popups.show(v.gains);
    if (v.picked.length > 0) guideEvent('drop_picked'); // W8 "Your land": before the seed events (a drop may BE the first seed)
    for (const g of v.gains) {
      if (g.itemId.endsWith('_seed')) guideEvent('seed_gained');
      if (g.itemId === 'stone_seed') guideEvent('stone_seed_gained');
    }
    if (v.gains.length > 0 || v.landmarks?.some((l) => l.gift)) h.bagChanged();
    if (h.onLand() && v.gains.some(g => g.itemId === 'stone_seed')) h.stoneFound?.();
    if (v.picked.length && !v.bagFull && !v.lanterns?.line && !v.landmarks?.length && h.onLand()) {
      const offer = crossNext(v.picked, offered);
      if (offer && firstHint('cross.' + offer.item)) {
        offered.add(offer.item);
        h.toast(offer.text, {
          label: 'Hotbar', keepDuringDoubleTap: true,
          run() {
            if (!h.onLand()) return;
            posts.offer(offer.item);
            void h.pinHarvest(offer.item);
          },
        });
      } else if (v.picked.some(d => d.from === 'block_break' && d.item === 'dirt_seed')) h.wildDirt?.();
      else if (h.harvestTrip && v.picked.some(d => d.from === 'harvest' && !d.item.endsWith('_seed'))) {
        const { materials } = await h.api.getInventory();
        if (drops !== v.drops || !h.onLand()) return;
        const meal = gardenSupper(v.picked, materials);
        if (meal) h.harvestTrip(meal.crop, meal.line);
      }
    }
    h.ring?.(v.ring ?? null);
    hunt.take(v.lanterns);
    if (v.lanterns?.line) h.toast(v.lanterns.line); // DC15 (BIG-LAND-4: no 'n of 5' counter)
    for (const l of v.landmarks ?? []) {
      const def = LANDMARKS.find((d) => d.id === l.id);
      const prize = l.gift ? `You received ${getFurnitureType(l.gift).name} and XP.` : def?.xp === false ? 'Scenic spot. Nothing to collect.' : 'You earned XP.';
      h.toast(`Found ${l.name}. ${prize}`);
    }
    if (v.bagFull && performance.now() - lastFull > BAG_FULL_GAP_MS) {
      lastFull = performance.now();
      h.toast(fullBagHint(v.drops));
    }
    if (v.grass) await h.grass(v.grass);
  };

  const step = (): void => {
    if (busy) return;
    busy = true;
    const now = performance.now();
    const dt = now - lastStep;
    lastStep = now;
    void h.api
      .realmDropsStep(dt)
      .then(take)
      .catch(() => undefined)
      .finally(() => (busy = false));
  };

  return {
    spawn: ground.spawn,
    update(dt: number, t: number): void {
      posts.update();
      wait -= dt * 1000;
      if (wait <= 0) {
        wait = SHOP_TICK_MS;
        step();
      }
      hunt.update(t);
      const me = h.avatar();
      fx.begin();
      if (harvestGems.pending()) {
        if (document.hidden || prefersReducedMotion() || !moneyFly().canFly()) harvestGems.clear();
        else harvestGems.draw(performance.now(), me, gem, collect, spot);
      }
      ground.update(dt, t, me, drops);
      fx.end(dt);
    },
    setCull: ground.setCull,
    get counts() { return ground.counts; },
    /** Step on the next frame (entering, a break just popped drops). */
    poke(): void {
      wait = 0;
    },
    clear(): void {
      posts.clear();
      harvestGems.clear();
      ground.clear();
      drops = [];
      lastStep = performance.now();
    },
    get drops(): readonly RealmDrop[] {
      return drops;
    },
    get picked(): number {
      return picked;
    },
  };
}

export type RealmDrops3d = ReturnType<typeof setupRealmDrops3d>;
