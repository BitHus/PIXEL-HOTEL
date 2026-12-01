// 3D living tables (RESEARCH-VISUAL VS 16): what a seated guest eats or drinks lies on the table in front of them while it lasts, and the empty
// mug or plate stays where the guest's mess is until the table is tidied. Pure looks from the guest list and the tavern's mess list; no rules.
// Models are POOLED per item (and per full / empty look): a model is cloned once (geometry and materials shared) and reused, so a serve builds no
// geometry. Nothing here is pickable (raycast off), so a tap on a plate still reaches the table or guest behind it.
import * as THREE from 'three';
import type { Guest, MaterialId, Mess } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { U } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import { itemModel } from '../room/itemModel.ts';
import { servedItem } from './guestPose.ts';

/** How far in front of a seated guest the item lies (world units), at a table and on the bar. */
const REACH_TABLE = 0.72;
const REACH_BAR = 0.55;

const noRaycast = (): void => {};

interface Shown {
  m: THREE.Group;
  key: string;
}

interface Want {
  item: MaterialId;
  empty: boolean;
  x: number;
  y: number;
  z: number;
  spin: number;
}

const poolKey = (item: MaterialId, empty: boolean): string => `${item}:${empty ? 'e' : 'f'}`;

export class LivingTables3d {
  private readonly root = new THREE.Group();
  private readonly templates = new Map<string, THREE.Group>();
  private readonly free = new Map<string, THREE.Group[]>();
  private readonly shown = new Map<string, Shown>();

  constructor(scene: THREE.Scene) {
    scene.add(this.root);
  }

  setVisible(on: boolean): void {
    this.root.visible = on;
  }

  /** The empty look: the mug's drink disc or the plate's food is hidden (child 1 of itemModel). */
  private template(item: MaterialId, empty: boolean): THREE.Group {
    const key = poolKey(item, empty);
    let t = this.templates.get(key);
    if (!t) {
      t = itemModel(item);
      if (empty) {
        const part = t.children[1];
        if (part) part.visible = false;
      }
      t.traverse((o) => {
        o.raycast = noRaycast;
      });
      this.templates.set(key, t);
    }
    return t;
  }

  private take(item: MaterialId, empty: boolean): THREE.Group {
    const key = poolKey(item, empty);
    let m = this.free.get(key)?.pop();
    if (!m) {
      // clone() does not copy the raycast override: set it again so the pooled copy is never a tap target.
      m = this.template(item, empty).clone(true);
      m.traverse((o) => {
        o.raycast = noRaycast;
      });
    }
    this.root.add(m);
    return m;
  }

  private give(s: Shown): void {
    this.root.remove(s.m);
    const list = this.free.get(s.key) ?? [];
    list.push(s.m);
    this.free.set(s.key, list);
  }

  /** Shows the served items of eating guests and the leftovers of `mess`; call with every guest or mess change. */
  sync(guests: readonly Guest[], mess: readonly Mess[]): void {
    const want = new Map<string, Want>();
    for (const g of guests) {
      const item = servedItem(g);
      if (!item) continue;
      const bar = g.kind2 === 'bar';
      const yaw = YAW[g.facing];
      const reach = bar ? REACH_BAR : REACH_TABLE;
      want.set(`g${g.id}`, { item, empty: false, x: g.x / U + Math.sin(yaw) * reach, y: (bar ? SURFACE_Y.bar : SURFACE_Y.table) ?? 0.82, z: g.y / U + Math.cos(yaw) * reach, spin: yaw });
    }
    for (const m of mess) {
      if (!m.dish) continue;
      const bar = m.seatIndex < 0;
      want.set(`m${m.id}`, { item: m.dish, empty: true, x: m.x / U, y: (bar ? SURFACE_Y.bar : SURFACE_Y.table) ?? 0.82, z: m.y / U, spin: m.id * 1.7 });
    }
    for (const [k, s] of this.shown) {
      const w = want.get(k);
      if (w && poolKey(w.item, w.empty) === s.key) continue;
      this.give(s);
      this.shown.delete(k);
    }
    for (const [k, w] of want) {
      let s = this.shown.get(k);
      if (!s) {
        s = { m: this.take(w.item, w.empty), key: poolKey(w.item, w.empty) };
        this.shown.set(k, s);
      }
      s.m.position.set(w.x, w.y, w.z);
      s.m.rotation.y = w.spin;
    }
  }

  /** Items on show. */
  get count(): number {
    return this.shown.size;
  }
}
