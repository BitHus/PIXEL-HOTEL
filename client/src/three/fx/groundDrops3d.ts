// Shared realm renderer. Positive IDs belong to the game. Negative IDs only illustrate
// rewards already committed by the API. Neither the animation nor its cleanup can pay.
import * as THREE from 'three';
import { DROP_CAP_PER_ROOM, DROP_LIFE_MS, ROOM_DROP_CAP, GEMS_GAIN_ID, spawnDrops, stepDrops, type Drop, type Rank } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { itemColor } from '../core/itemColor.ts';
import { InstancedParts, setInstColor } from '../realm/instancedParts.ts';
import { FLY_IN_S, flyCurve, followK, magnetLift } from './gemLook.ts';
import { lootPop } from './lootPop.ts';
import { dropLate, dropModel } from './dropShapes.ts';
import { audio3d } from '../audio/audio3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { GemLayer } from './gems3d.ts';

const GLOW: Partial<Record<Rank, number>> = { rare: 0xd8dee9, ultra_rare: 0xffc83d, legendary: 0xff4fd8 };
/** RARE BLOCKS (7 Dec): the extra pickup pop per rank (colour, particles): the world rank colours sky / orchid / gold. */
const PICKUP_EXTRA: Partial<Record<Rank, readonly [string, number]>> = { rare: ['#0099db', 6], ultra_rare: ['#b55088', 10], legendary: ['#feae34', 16] };
interface View {
  item: string;
  born: number;
  fromH: number;
  popped: boolean;
  root: THREE.Group;
  chunk: THREE.Object3D | undefined;
  glow: THREE.Mesh | null;
  rank: Rank;
  /** The pop colour on arrival. */
  color: string;
  x: number;
  y: number;
  z: number;
  fly: number;
  /** Starting height of the last flight, including any lift from the magnet. */
  flyY: number;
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

type Point3 = { x: number; y: number; z: number };
export type Reward = { itemId: string; count?: number; qty?: number; rank?: Rank };
type Ground = Drop & { lvl?: number };
interface Hooks {
  scale?: number;
  /** When supplied, the scene brackets update() with begin/end. */
  particles?: GemLayer;
  onPop?(x: number, z: number, rank: Rank): void;
  onPickup?(item: string, rank: Rank): void;
  hold?(x: number, z: number, rank: Rank, t: number): { until: number; fromH: number } | null | undefined;
}

export function groundDrops(parent: THREE.Object3D, hooks: Hooks = {}) {
  const parts = new InstancedParts(parent);
  const fx = hooks.particles ?? new GemLayer(parent, 48);
  const views = new Map<number, View>();
  const scale = hooks.scale ?? 1.5;
  let visuals: Ground[] = [];
  let serial = 0;
  // Reuse a bounded number of proxies during a continuous harvest or fight.
  const pool: View[] = [];
  function release(v: View): void {
    parts.remove(v.root);
    if (pool.length < ROOM_DROP_CAP && !dropLate(v.item)) pool.push(v);
  }

  function spawn(items: readonly Reward[], at: Point3): void {
    const stacks = items.filter(g => g.itemId !== GEMS_GAIN_ID).map(g => ({
      item: g.itemId, qty: g.count ?? g.qty ?? 1, ...(g.rank && { rank: g.rank }),
    }));
    const batch = spawnDrops({ x: at.x * U, y: at.z * U }, stacks, serial + 1, ROOM_DROP_CAP);
    for (const d of batch.drops) visuals.push({ ...d, id: --serial, lvl: at.y });
    // Never simulate an arrival for a distant stack displaced by the visual cap.
    for (const d of visuals.splice(0, Math.max(0, visuals.length - ROOM_DROP_CAP))) {
      const v = views.get(d.id);
      if (v) release(v);
      views.delete(d.id);
    }
  }

  return {
    spawn, views,
    setCull(needs: InstancedParts['cull']) { parts.cull = needs; },
    get counts() { return { drops: views.size, drawn: parts.drawn }; },
    clear() {
      pool.length = 0;
      parts.clear();
      views.clear();
      visuals = [];
    },
    update(dt: number, t: number, me: Point3, saved: readonly Ground[] = [], unit = U): void {
      if (visuals.length) {
        visuals = stepDrops(visuals, { x: me.x * U, y: me.z * U }, dt * 1000, () => true)
          .drops.filter(d => d.ageMs < DROP_LIFE_MS);
      }
      const here = new Set<number>();
      const k = followK(dt);
      const reduced = (saved.length + visuals.length + views.size > 0) && prefersReducedMotion();
      if (!hooks.particles) fx.begin();
      // A full run bag can leave extra stacks behind. Draw the nearest first.
      let visible = saved;
      if (saved.length > DROP_CAP_PER_ROOM) {
        const distance = (d: Ground) => (d.x - me.x * unit) ** 2 + (d.y - me.z * unit) ** 2;
        visible = [...saved].sort((a, b) => distance(a) - distance(b)).slice(0, DROP_CAP_PER_ROOM);
      }
      for (const d of visuals.length ? [...visible, ...visuals] : visible) {
        const u = d.id < 0 ? U : unit;
        const x = d.x / u, z = d.y / u, y = d.lvl ?? 0;
        here.add(d.id);
        let v = views.get(d.id);
        if (v && (v.fly >= 0 || v.item !== d.item || v.rank !== d.rank)) {
          release(v);
          views.delete(d.id);
          v = undefined;
        }
        if (!v) {
          const index = pool.findIndex(p => p.item === d.item && p.rank === d.rank);
          const recycled = index >= 0 ? pool.splice(index, 1)[0] : undefined;
          const root = recycled?.root ?? dropProxy(d.item, d.rank);
          const glow = recycled?.glow ?? glowRing(d.rank);
          if (!recycled && glow) root.add(glow);
          const hold = hooks.hold?.(x, z, d.rank, t);
          v = { root, glow, chunk: root.getObjectByName('chunk'), rank: d.rank, item: d.item, color: itemColor(d.item), x, y, z,
            fly: -1, flyY: y, born: hold?.until ?? t, fromH: hold?.fromH ?? 0.25, popped: false };
          views.set(d.id, v);
          parts.add(root);
        }
        v.x += (x - v.x) * k;
        v.z += (z - v.z) * k;
        v.y += (y - v.y) * k;
        const bob = d.state === 'rest' && !reduced ? Math.sin(t * 3 + d.id) * 0.04 : 0;
        const arc = d.state === 'magnet' ? magnetLift(Math.hypot(x - me.x, z - me.z) * u) : 0;
        v.root.position.set(v.x, v.y + bob + arc, v.z);
        if (v.chunk && !reduced) v.chunk.rotation.y = t * 2 + d.id;
      }
      for (const [id, v] of views) {
        const age = t - v.born;
        v.root.visible = age >= 0;
        if (!v.root.visible) continue;
        if (!v.popped) {
          hooks.onPop?.(v.x, v.z, v.rank);
          v.popped = true;
        }
        const pop = lootPop(age, v.rank, v.fromH, reduced);
        v.root.scale.setScalar(scale * pop.scale);
        if (here.has(id)) v.root.position.y += pop.lift;
        if (v.glow) {
          // The old per-drop material colour x opacity, as the instance colour of the shared additive ring.
          const c = v.glow.userData.instColor as THREE.Color;
          if (v.rank === 'legendary') c.setHSL((t * 0.4 + id * 0.13) % 1, 0.9, 0.6);
          else c.set(GLOW[v.rank]!);
          c.multiplyScalar(0.55 + Math.sin(t * 4 + id) * 0.2);
        }
        if (here.has(id) && v.fly < 0) continue;
        if (v.fly < 0) {
          if (visible !== saved && saved.some(d => d.id === id)) {
            release(v);
            views.delete(id);
            continue;
          }
          v.fly = 0;
          v.flyY = v.root.position.y;
        }
        v.fly += dt / FLY_IN_S;
        const c = flyCurve(v.fly);
        v.root.position.set(v.x + (me.x - v.x) * c.p, v.flyY + (me.y + 0.9 - v.flyY) * c.p + c.lift, v.z + (me.z - v.z) * c.p);
        v.root.scale.setScalar(scale * Math.max(0.01, c.scale));
        if (v.fly >= 1) {
          fx.pop(me.x, me.y + 0.9, me.z, v.color);
          if (hooks.onPickup) hooks.onPickup(v.item, v.rank);
          else audio3d.pickup(v.rank);
          // RARE BLOCKS (7 Dec): a better pickup beat for rare things: a second pop in the rank's world colour (blocks/rareBlockFx.ts), bigger by rank
          const extra = PICKUP_EXTRA[v.rank];
          if (extra) fx.pop(me.x, me.y + 1.05, me.z, extra[0], extra[1]);
          release(v);
          views.delete(id);
        }
      }
      if (!hooks.particles) fx.end(dt);
      parts.sync();
    },
  };
}
