// REALM DROPS (B1 S3/S4; game/roomDrops3d.ts for the realm): the realm's ground drops. About every SHOP_TICK_MS it asks the GameAPI to
// step them (realmDropsStep: the pop, the magnet, pickups into the bag within REALM_DROP_LEVELS, life end) and draws what comes back:
// the mine's drop model on a rank glow ring, lying on its level (RealmDrop.lvl), the pop arc, a bob at rest, and the FLY-IN to the
// avatar on pickup. Draws only.
// OW4: each drop is a PROXY group (a clone of one cached model per item and rank, never in the scene) drawn by InstancedParts: one
// InstancedMesh per (geometry, material), so a drop party costs a handful of draw calls. The rank glow ring is ONE shared additive material
// per rank; its per-drop pulse (and the legendary hue) is the instance colour (additive: colour x opacity looks the same as before).
import { firstHint } from '../core/hintOnce.ts';
import * as THREE from 'three';
import { fullBagHint, gardenSupper } from './gardenSupper.ts';
import { getFurnitureType, LANDMARKS, popHeight, SHOP_TICK_MS, type GameAPI, type Rank, type CropType, type RealmDrop, type RealmDropsView } from '@pixel-hotel/shared';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { U } from '../kit.ts';
import { itemColor } from '../core/itemColor.ts';
import { InstancedParts, setInstColor } from './instancedParts.ts';
import { FLY_IN_S, flyCurve, followK, HOP_S, hopLift, magnetLift } from '../fx/gemLook.ts';
import { harvestGems } from '../fx/harvestGems.ts';
import { moneyFly } from '../fx/moneyFly3d.ts';
import { audio3d } from '../audio/audio3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { GemLayer } from '../fx/gems3d.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { createLanternHunt3d } from './lanternHunt3d.ts';
import { dropLate } from '../fx/dropShapes.ts';
import { dropModel } from '../mine/mineMobs3d.ts';
import { crossNext, type BuildSite } from './crossNext.ts';
import { crossPosts3d } from './crossPosts3d.ts';

const GLOW: Partial<Record<Rank, number>> = { rare: 0xd8dee9, ultra_rare: 0xffc83d, legendary: 0xff4fd8 };
/** RARE BLOCKS (7 Dec): the extra pickup pop per rank (colour, particles): the world rank colours sky / orchid / gold. */
const PICKUP_EXTRA: Partial<Record<Rank, readonly [string, number]>> = { rare: ['#0099db', 6], ultra_rare: ['#b55088', 10], legendary: ['#feae34', 16] };
/** Realm drops draw a little bigger than the mine's (the realm is seen from farther away). */
const SCALE = 1.5;
const BAG_FULL_GAP_MS = 4000;

interface View {
  root: THREE.Group;
  glow: THREE.Mesh | null;
  rank: Rank;
  /** The pop colour on arrival. */
  color: string;
  x: number;
  y: number;
  z: number;
  fly: number;
  /** The hop on its own spot before it comes to you: 0..1 of HOP_S, 1 = done (JOYS D5). */
  hop: number;
}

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

const glowGeo = new THREE.RingGeometry(0.2, 0.3, 24).rotateX(-Math.PI / 2);
const glowMats = new Map<Rank, THREE.MeshBasicMaterial>();
/** A rank glow ring: shared geometry and one white additive material per rank; the colour x pulse is the instance colour (update). */
function glowRing(rank: Rank): THREE.Mesh | null {
  const c = GLOW[rank];
  if (c === undefined) return null;
  let m = glowMats.get(rank);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    glowMats.set(rank, m);
  }
  const ring = new THREE.Mesh(glowGeo, m);
  ring.position.y = 0.025;
  setInstColor(ring, new THREE.Color(c).multiplyScalar(0.75));
  return ring;
}

const models = new Map<string, THREE.Group>();
/** The mine's drop model, built once per item and rank and cloned (shared geometry and material: instanced). */
function dropProxy(item: string, rank: Rank): THREE.Group {
  const k = `${item}|${rank}`;
  let t = models.get(k);
  if (!t) {
    t = dropModel(item, rank);
    if (dropLate(item)) return t; // its fish is still on the way: this one changes by itself, the next one is asked again
    models.set(k, t);
  }
  return t.clone();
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
  const parts = new InstancedParts(group);
  const hunt = createLanternHunt3d(group, h.avatar); // DC15
  const views = new Map<number, View>();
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
    for (const d of [...v.picked, ...v.banked]) {
      const view = views.get(d.id);
      if (view && view.fly < 0) view.fly = 0;
    }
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
    update(dt: number, t: number): void {
      posts.update();
      wait -= dt * 1000;
      if (wait <= 0) {
        wait = SHOP_TICK_MS;
        step();
      }
      hunt.update(t);
      const here = new Set<number>();
      const me = h.avatar();
      const k = followK(dt);
      fx.begin();
      if (harvestGems.pending()) {
        if (document.hidden || prefersReducedMotion() || !moneyFly().canFly()) harvestGems.clear();
        else harvestGems.draw(performance.now(), me, gem, collect, spot);
      }
      for (const d of drops) {
        here.add(d.id);
        let v = views.get(d.id);
        if (!v) {
          const root = dropProxy(d.item, d.rank);
          const glow = glowRing(d.rank);
          if (glow) root.add(glow);
          root.scale.setScalar(SCALE);
          v = { root, glow, rank: d.rank, color: itemColor(d.item), x: d.x / U, y: d.lvl, z: d.y / U, fly: -1, hop: 0 };
          views.set(d.id, v);
          parts.add(root);
        }
        if (v.fly >= 0) continue;
        if (d.state === 'magnet' && v.hop < 1) {
          // JOYS D5: first a little jump where it lies, then it comes.
          v.hop += dt / HOP_S;
          v.root.position.set(v.x, v.y + popHeight(d) / U + hopLift(v.hop), v.z);
          continue;
        }
        v.x += (d.x / U - v.x) * k;
        v.z += (d.y / U - v.z) * k;
        v.y += (d.lvl - v.y) * k;
        const bob = d.state === 'rest' ? Math.sin(t * 3 + d.id) * 0.04 : 0;
        const arc = d.state === 'magnet' ? magnetLift(Math.hypot(d.x - me.x * U, d.y - me.z * U)) : 0;
        v.root.position.set(v.x, v.y + popHeight(d) / U + bob + arc, v.z);
        const chunk = v.root.getObjectByName('chunk');
        if (chunk) chunk.rotation.y = t * 2 + d.id;
      }
      for (const [id, v] of views) {
        if (v.glow) {
          // The old per-drop material colour x opacity, as the instance colour of the shared additive ring.
          const c = v.glow.userData.instColor as THREE.Color;
          if (v.rank === 'legendary') c.setHSL((t * 0.4 + id * 0.13) % 1, 0.9, 0.6);
          else c.set(GLOW[v.rank]!);
          c.multiplyScalar(0.55 + Math.sin(t * 4 + id) * 0.2);
        }
        if (here.has(id) && v.fly < 0) continue;
        if (v.fly < 0) v.fly = 0;
        if (v.hop < 1) {
          v.hop += dt / HOP_S;
          v.root.position.set(v.x, v.y + hopLift(v.hop), v.z);
          continue;
        }
        v.fly += dt / FLY_IN_S;
        const c = flyCurve(v.fly);
        v.root.position.set(v.x + (me.x - v.x) * c.p, v.y + (me.y + 0.9 - v.y) * c.p + c.lift, v.z + (me.z - v.z) * c.p);
        v.root.scale.setScalar(SCALE * Math.max(0.01, c.scale));
        if (v.fly >= 1) {
          fx.pop(me.x, me.y + 0.9, me.z, v.color);
          audio3d.pickup(v.rank); // the same clink as in the rooms (24 Dec)
          // RARE BLOCKS (7 Dec): a better pickup beat for rare things: a second pop in the rank's world colour (blocks/rareBlockFx.ts), bigger by rank
          const extra = PICKUP_EXTRA[v.rank];
          if (extra) fx.pop(me.x, me.y + 1.05, me.z, extra[0], extra[1]);
          parts.remove(v.root);
          views.delete(id);
        }
      }
      fx.end(dt);
      parts.sync();
    },
    /** G2-1: the realm's view test for the drop proxies (realmCull.ts; null = draw them all). */
    setCull(needs: ((box: THREE.Box3, casts: boolean) => boolean) | null): void {
      parts.cull = needs;
    },
    /** OW4: drops shown and instanced meshes drawn (perf, e2e). */
    get counts(): { drops: number; drawn: number } {
      return { drops: views.size, drawn: parts.drawn };
    },
    /** Step on the next frame (entering, a break just popped drops). */
    poke(): void {
      wait = 0;
    },
    clear(): void {
      posts.clear();
      harvestGems.clear();
      parts.clear();
      views.clear();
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
