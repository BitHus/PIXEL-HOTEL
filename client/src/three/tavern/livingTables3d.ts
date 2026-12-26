// 3D living tables (RESEARCH-VISUAL VS 16): what a seated guest eats or drinks lies on the table in front of them while it lasts, and the empty
// mug or plate stays where the guest's mess is until the table is tidied. Pure looks from the guest list and the tavern's mess list; no rules.
// Models are POOLED per item (and per full / empty look): a model is cloned once (geometry and materials shared) and reused, so a serve builds no
// geometry. Nothing here is pickable (raycast off), so a tap on a plate still reaches the table or guest behind it.
import * as THREE from 'three';
import { footprintRect, kitchenZone, tavernSeats, type FurnitureItem, type Guest, type MaterialId, type Mess, type Room } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { U } from '../kit.ts';
import { surfaceY } from '../room/roomView.ts';
import { steam } from './carryKit.ts';
import { bakedCarryModel, mergeBaked } from './carryModels3d.ts';
import { DishSteam3d } from './dishSteam3d.ts';
import { servedItem } from './guestPose.ts';
import { spreadPlates, type PlateSlot } from './plateSpacing.ts';

/** How far in front of a seated guest the item lies (world units), at a table and on the bar. */
const REACH_TABLE = 0.72;
const REACH_BAR = 0.55;

/** Build mode, the full dish and its empty plate use the same visual setting. */
export function servedPose(seat: Pick<Guest, 'x' | 'y' | 'facing'>, bar: boolean, table?: FurnitureItem) {
  const spin = YAW[seat.facing];
  const reach = bar ? REACH_BAR : REACH_TABLE;
  const height = surfaceY(bar ? 'bar' : table?.typeId ?? 'table');
  if (!bar && table?.typeId === 'table') {
    // The starter has a candle in the middle and a raised runner across its short axis.
    // End dishes sit on wood. Side dishes sit on the cloth, clear of the 0.41-wide rims.
    const r = footprintRect(table);
    const wide = r.w > r.h;
    const cx = r.x + r.w / 2, cz = r.y + r.h / 2;
    const end = wide === (seat.facing === 'left' || seat.facing === 'right');
    const along = (end ? 0.74 : 0.36) * ((wide ? seat.x - cx : seat.y - cz) < 0 ? -1 : 1);
    const across = end ? 0 : 0.225 * ((wide ? seat.y - cz : seat.x - cx) < 0 ? -1 : 1);
    return {
      x: cx / U + (wide ? along : across),
      y: height + (end ? 0 : 0.017),
      z: cz / U + (wide ? across : along),
      spin,
    };
  }
  return {
    x: seat.x / U + Math.sin(spin) * reach,
    y: height,
    z: seat.y / U + Math.cos(spin) * reach,
    spin,
  };
}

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
  top?: PlateSlot['top'];
}

const poolKey = (item: MaterialId, empty: boolean): string => `${item}:${empty ? 'e' : 'f'}`;

export class LivingTables3d {
  private readonly root = new THREE.Group();
  /**
   * TAVPERF 10 DEC: the pooled models are placed here, OFF the scene; what is drawn is ONE merged batch of them all (carryModels3d.ts
   * mergeBaked: a mesh per material + one shadow proxy), rebuilt only when what lies on the tables changes (signature), never per frame.
   * Before, every mug drew 11 meshes twice (main + shadow pass): 3 mugs were 66 draw calls.
   */
  private readonly hold = new THREE.Group();
  private readonly batch = new THREE.Group();
  /** The steam over every hot dish that is being eaten. */
  private readonly vapour = new DishSteam3d(this.root);
  private batchSig = '';
  private readonly templates = new Map<string, THREE.Group>();
  private readonly free = new Map<string, THREE.Group[]>();
  private readonly shown = new Map<string, Shown>();
  /** TAVERN 10 DEC: guests whose mug is up in the hand for a toast (their table mug is hidden meanwhile). */
  private readonly lifted = new Set<number>();
  private lastGuests: readonly Guest[] = [];
  private lastMess: readonly Mess[] = [];

  constructor(scene: THREE.Scene, private readonly layout?: {
    room: Room;
    items: readonly FurnitureItem[];
    setTableware?(settings: Iterable<Want>): void;
    onTableLayout?: () => void;
  }) {
    this.root.add(this.batch);
    scene.add(this.root);
    if (layout?.setTableware) layout.onTableLayout = () => {
      if (this.root.visible) this.sync(this.lastGuests, this.lastMess);
    };
  }

  /** The merged layer that is drawn (tests: the draw-call budget). */
  get drawn(): THREE.Object3D {
    return this.batch;
  }

  /** Re-merges the batch when an item came, went, moved or was lifted (a signature of what shows). */
  private rebatch(): void {
    let sig = '';
    for (const [k, s] of this.shown) sig += `${k}:${s.key}:${s.m.visible ? 1 : 0}:${s.m.position.x},${s.m.position.y},${s.m.position.z},${s.m.rotation.y}|`;
    if (sig === this.batchSig) return;
    this.batchSig = sig;
    for (const c of [...this.batch.children]) {
      (c as THREE.Mesh).geometry?.dispose();
      this.batch.remove(c);
    }
    this.hold.updateMatrixWorld(true);
    mergeBaked([...this.shown.values()].map((s) => s.m), this.batch);
  }

  setVisible(on: boolean): void {
    this.root.visible = on;
    if (!on) this.layout?.setTableware?.([]);
  }

  /** The empty look: the drink, the food and the steam are hidden (setCarryEmpty). */
  private template(item: MaterialId, empty: boolean): THREE.Group {
    const key = poolKey(item, empty);
    let t = this.templates.get(key);
    if (!t) {
      // TAVPERF 10 DEC: the BAKED look (carryModels3d.ts bakedCarryModel: a few draw calls instead of 8 to 14 per mug or plate).
      t = bakedCarryModel(item, empty);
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
    this.hold.add(m);
    return m;
  }

  private give(s: Shown): void {
    this.hold.remove(s.m);
    const list = this.free.get(s.key) ?? [];
    list.push(s.m);
    this.free.set(s.key, list);
  }

  /** Shows the served items of eating guests and the leftovers of `mess`; call with every guest or mess change. */
  sync(guests: readonly Guest[], mess: readonly Mess[]): void {
    this.lastGuests = guests;
    this.lastMess = mess;
    const want = new Map<string, Want>();
    const layout = this.layout;
    const seats = layout?.room.kind === 'shop' ? tavernSeats(layout.items, layout.room.id, kitchenZone(layout.room)) : [];
    const setting = (uid: number, index: number, spot?: Mess) => {
      const seat = seats.find(s => s.uid === uid && s.index === index);
      // A moved chair must not pull old dishes away from their pickup point.
      if (!seat || (spot && (spot.x !== seat.spot.x || spot.y !== seat.spot.y))) return;
      const table = layout?.items.find(i => i.uid === seat.tableUid);
      if (!table) return;
      const r = footprintRect(table);
      return { ...servedPose(seat, false, table), top: { x0: r.x / U, x1: (r.x + r.w) / U, z0: r.y / U, z1: (r.y + r.h) / U } };
    };
    for (const g of guests) {
      const item = servedItem(g);
      if (!item) continue;
      const pose = g.seat && g.kind2 !== 'bar' ? setting(g.seat.uid, g.seat.index) : undefined;
      want.set(`g${g.id}`, { item, empty: false, ...(pose ?? servedPose(g, g.kind2 === 'bar')) });
    }
    for (const m of mess) {
      if (!m.dish) continue;
      const bar = m.seatIndex < 0;
      const pose = !bar ? setting(m.seatUid, m.seatIndex, m) : undefined;
      want.set(`m${m.id}`, {
        item: m.dish, empty: true, spin: m.id * 1.7,
        x: pose?.x ?? m.x / U, y: pose?.y ?? surfaceY(bar ? 'bar' : 'table'), z: pose?.z ?? m.y / U, ...(pose ? { top: pose.top } : {}),
      });
    }
    // Settings of one table never overlap and stay on its top (a corner pair, a sofa beside a table).
    const spread = spreadPlates([...want.values()] as (Want & PlateSlot)[]);
    [...want.keys()].forEach((k, i) => want.set(k, spread[i]!));
    // Reserve the same space through a toast and the empty-plate phase.
    if (this.root.visible) layout?.setTableware?.(want.values());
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
      s.m.visible = !(k.startsWith('g') && this.lifted.has(Number(k.slice(1))));
    }
    this.vapour.set([...want.values()].filter((w) => !w.empty && this.hot(w.item)));
    this.rebatch();
  }

  /** A dish whose model carries a curl of steam (dishParts3d.ts curl). */
  private hot(item: MaterialId): boolean {
    return this.template(item, false).children.some((c) => (c as THREE.Mesh).material === steam());
  }

  /** Hot dishes that steam now. */
  get steaming(): number {
    return this.vapour.count;
  }

  /** TAVERN 10 DEC: guest `id` lifts the mug off the table for a toast (up) or puts it back. */
  lift(id: number, up: boolean): void {
    if (up) this.lifted.add(id);
    else this.lifted.delete(id);
    const s = this.shown.get(`g${id}`);
    if (s) s.m.visible = !up;
    this.rebatch();
  }

  /** Items on show. */
  get count(): number {
    return this.shown.size;
  }
}
