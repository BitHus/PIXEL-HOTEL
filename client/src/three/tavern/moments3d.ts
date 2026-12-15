// D26 TAVERN MOMENTS in 3D (ROADMAP D26, IDEAS-14DEC A12 + A8; rules of the moment in moments.ts). LOOK ONLY: no rule, no save, no money.
// CLOSING (the OPEN sign turns Closed): a soft veil dims the room (the HUD stays bright: the veil is the first child of the UI layer), the
// candles go out one after another, the big fires burn lower, and once the last guest has left the chairs go up on the tables (upturned
// copies merged into one batch; the real chairs are hidden through RoomView3d.setHidden, never while building or while you sit).
// OPENING: the chairs come down at once and the candles light one by one from the bar outward. THE TIP JAR on a free bar piece next to the
// register fills a step per tip this session and rings empty when you close. Reduced motion: every change at once, no pop.
// Cost: the jar 2 meshes (no shadow), the chairs up 1 batch (only while closed and empty: never at the busy peak); no new lights.
import * as THREE from 'three';
import { getFurnitureType, type FurnitureItem, type TavernClientEvent } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { flameGeometry } from '../fx/flame3d.ts';
import { flames, reducedMotion, U, mat, type Flame } from '../kit.ts';
import { furnitureModel, SURFACE_Y } from '../models.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { seatHeight } from './guestPose.ts';
import { CANDLE_SIZE_MAX, CLOSED_FIRE, candleOrder, candlesLit, chairSpots, chairsUp, isTip, jarLevel, veilStep } from './moments.ts';

/** The tip jar (world units): radius, height of the glass, the coin column's inset. */
const JAR_R = 0.085;
const JAR_H = 0.2;
const COIN_R = 0.07;
/** The jar's small hop when a tip drops in (s). */
const JAR_POP_S = 0.25;

export interface MomentsHooks {
  scene: THREE.Scene;
  room: RoomView3d;
  /** The HUD layer: the veil goes in first, under every HUD element. */
  ui: HTMLElement;
  /** Is the own avatar sitting (the chairs stay down while you sit)? */
  seated(): boolean;
}

/** The free bar piece nearest the register (where the jar stands), or the register's own piece; null = no bar. */
export function jarPiece(items: readonly FurnitureItem[]): FurnitureItem | null {
  const bars = items.filter((i) => i.typeId === 'bar');
  if (bars.length === 0) return null;
  const till = items.find((i) => getFurnitureType(i.typeId)?.till === true && i.onItemUid !== null);
  const from = bars.find((b) => b.uid === till?.onItemUid) ?? bars[0]!;
  const taken = new Set(items.map((i) => i.onItemUid).filter((u): u is number => u !== null));
  const free = bars.filter((b) => !taken.has(b.uid)).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y) || a.uid - b.uid);
  return free[0] ?? from;
}

/** Pieces whose single seat may go up on a table (one-cell chairs and stools on the floor). */
function isLoneChair(i: FurnitureItem): boolean {
  const t = getFurnitureType(i.typeId);
  return !!t && t.sittable && !t.wall && i.onItemUid === null && t.seats.length === 1 && t.seats[0]!.pose !== 'lie' && t.w === 32 && t.d === 32;
}

/** Guest tables a chair may go up on (a surface with no seats and no work on it: not the bar, a stove, a barrel, taps or the hatch). */
function isTable(i: FurnitureItem): boolean {
  const t = getFurnitureType(i.typeId);
  return !!t && t.surface && !t.wall && i.typeId !== 'bar' && t.seats.length === 0 && !t.till && !t.taps && !t.stash && !t.cooks && !t.brews;
}

const inside = (o: THREE.Object3D, root: THREE.Object3D): boolean => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === root) return true;
  return false;
};

let candleRadius = -1;
/** True for a kit flame the size of a candle (the shared flame geometry grows with the size). */
function isCandle(f: Flame): boolean {
  if (candleRadius < 0) {
    const g = flameGeometry(CANDLE_SIZE_MAX);
    if (!g.boundingSphere) g.computeBoundingSphere();
    candleRadius = g.boundingSphere?.radius ?? 0;
  }
  const g = f.mesh.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  return (g.boundingSphere?.radius ?? 0) <= candleRadius + 1e-6;
}

export class TavernMoments3d {
  private readonly jar = new THREE.Group();
  private readonly coins: THREE.Mesh;
  private readonly up = new THREE.Group();
  private readonly veil: HTMLDivElement;
  private veilNow = 0;
  /** The tavern life starts with the player in the tavern (its enter / leave follow the room switches). */
  private here = true;
  private open: boolean | null = null;
  private turnedAt = -Infinity;
  private tips = 0;
  private level = 0;
  private popT = 0;
  private itemsSeen: readonly FurnitureItem[] | null = null;
  private upKey = '';
  private hidingChairs = false;
  /** On the way in: the veil jumps to where it belongs (nothing replays). */
  private snap = true;
  private buildOn: () => boolean = () => false;
  /** The flames this moment changed: their own base light and visibility, to put back. */
  private readonly touched = new Map<Flame, { base: number; visible: boolean }>();
  private candles: Flame[] = [];
  private fires: Flame[] = [];
  private flameCount = -1;

  constructor(private readonly h: MomentsHooks) {
    this.jar.name = 'tavern-tip-jar';
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(JAR_R, JAR_R * 0.92, JAR_H, 10, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xd8eef2, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }),
    );
    glass.position.y = JAR_H / 2;
    glass.renderOrder = 3;
    this.coins = new THREE.Mesh(new THREE.CylinderGeometry(COIN_R, COIN_R * 0.95, 1, 10), mat('gold'));
    this.coins.visible = false;
    for (const m of [glass, this.coins]) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.raycast = () => {};
    }
    this.jar.add(this.coins, glass);
    this.jar.visible = false;
    this.up.name = 'tavern-chairs-up';
    h.scene.add(this.jar, this.up);
    this.veil = document.createElement('div');
    this.veil.className = 'tavern-veil';
    Object.assign(this.veil.style, { position: 'absolute', inset: '0', background: '#120c1e', opacity: '0', pointerEvents: 'none' } satisfies Partial<CSSStyleDeclaration>);
    this.veil.hidden = true;
    h.ui.prepend(this.veil);
  }

  /** Build mode owns the hidden set while it is on (main.ts wires it once build exists). */
  setBuildOn(f: () => boolean): void {
    this.buildOn = f;
  }

  /** Every tavern event: a guest who finished with a tip drops it in the jar (counted even while you are away). */
  onEvent(e: TavernClientEvent): void {
    if (e.t !== 'coins' || !isTip(e.mess)) return;
    this.tips++;
    if (this.here && !reducedMotion()) this.popT = JAR_POP_S;
  }

  /** The tips in the jar this session (e2e / tests). */
  get tipCount(): number {
    return this.tips;
  }

  enter(): void {
    this.here = true;
    this.turnedAt = -Infinity; // nothing replays on the way in
    this.itemsSeen = null;
    this.snap = true;
  }

  leave(): void {
    this.here = false;
    this.restoreFlames();
    this.chairsDown();
    this.jar.visible = false;
    this.veilNow = 0;
    this.veil.style.opacity = '0';
    this.veil.hidden = true;
  }

  /** Every frame while the tavern life runs. `open` = the sign; `guests` = how many guests are in the tavern. */
  update(dt: number, t: number, open: boolean, guests: number): void {
    if (this.open !== open) {
      const was = this.open;
      this.open = open;
      if (was === null) this.turnedAt = -Infinity;
      else {
        this.turnedAt = t;
        if (!open && this.tips > 0) {
          this.tips = 0; // the jar rings empty at closing
          if (this.here) audio3d.sfx('coins');
        }
      }
    }
    if (!this.here || this.h.room.room.kind !== 'shop') {
      this.veil.hidden = true;
      return;
    }
    const reduced = reducedMotion();
    const items = this.h.room.items;
    if (items !== this.itemsSeen) {
      this.itemsSeen = items;
      this.placeJar(items);
      this.upKey = '';
      this.flameCount = -1; // rebuilt models bring new flames
    }
    if (flames.length !== this.flameCount) this.collectFlames();
    // The jar.
    const goal = jarLevel(this.tips);
    this.level = reduced ? goal : this.level + (goal - this.level) * Math.min(1, dt * 6);
    this.drawJar(dt);
    // The veil.
    this.veilNow = veilStep(this.veilNow, open, dt, reduced || this.snap);
    this.snap = false;
    this.veil.hidden = this.veilNow <= 0.001;
    this.veil.style.opacity = this.veilNow.toFixed(3);
    // The candles and fires.
    this.drawFlames(open, t - this.turnedAt, reduced);
    // The chairs.
    const building = this.buildOn();
    const want = chairsUp({ open, guests, seated: this.h.seated(), building });
    if (building && this.hidingChairs) {
      this.hidingChairs = false;
      this.clearUp();
      this.upKey = '';
      this.h.room.setHidden(new Set()); // build mode takes the hidden set over
      return;
    }
    if (building) return;
    const key = want ? 'up' : '';
    if (key !== this.upKey) {
      this.upKey = key;
      if (want) this.chairsUpNow(items);
      else this.chairsDown();
    }
  }

  private placeJar(items: readonly FurnitureItem[]): void {
    const piece = jarPiece(items);
    const top = piece ? this.h.room.topOf(piece.uid) : null;
    const c = piece ? this.h.room.centreOf(piece.uid) : null;
    if (!piece || !top || !c) {
      this.jar.visible = false;
      return;
    }
    const onTop = items.some((i) => i.onItemUid === piece.uid);
    const y = SURFACE_Y.bar ?? top.y;
    // On the register's own piece (no free piece): beside the register, toward the guests' side.
    this.jar.position.set(c.x / U + (onTop ? 0.3 : 0.12), y, c.y / U + 0.12);
    this.jar.visible = true;
  }

  private drawJar(dt: number): void {
    if (!this.jar.visible) return;
    const fill = Math.max(0, Math.min(1, this.level)) * (JAR_H - 0.03);
    this.coins.visible = fill > 0.004;
    this.coins.scale.y = Math.max(0.001, fill);
    this.coins.position.y = 0.01 + fill / 2;
    if (this.popT > 0) {
      this.popT = Math.max(0, this.popT - dt);
      const k = this.popT / JAR_POP_S;
      this.jar.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12);
    } else this.jar.scale.setScalar(1);
  }

  private collectFlames(): void {
    this.flameCount = flames.length;
    const mine = flames.filter((f) => inside(f.mesh, this.h.room.group));
    const candles = mine.filter(isCandle);
    this.fires = mine.filter((f) => !candles.includes(f));
    const from = this.jar.visible ? { x: this.jar.position.x, y: this.jar.position.z } : { x: 0, y: 0 };
    const at = candles.map((f) => {
      const p = f.mesh.getWorldPosition(new THREE.Vector3());
      return { x: p.x, y: p.z };
    });
    this.candles = candleOrder(at, from).map((i) => candles[i]!);
  }

  private keep(f: Flame): { base: number; visible: boolean } {
    let k = this.touched.get(f);
    if (!k) {
      k = { base: f.base, visible: f.mesh.visible };
      this.touched.set(f, k);
    }
    return k;
  }

  private drawFlames(open: boolean, elapsedS: number, reduced: boolean): void {
    const lit = candlesLit(this.candles.length, open, elapsedS, reduced);
    this.candles.forEach((f, i) => {
      const on = i < lit;
      if (on && !this.touched.has(f)) return;
      const k = this.keep(f);
      f.mesh.visible = on ? k.visible : false;
      f.base = on ? k.base : 0;
      if (on) this.touched.delete(f);
    });
    for (const f of this.fires) {
      if (open && !this.touched.has(f)) continue;
      const k = this.keep(f);
      f.base = open ? k.base : k.base * CLOSED_FIRE;
      if (open) this.touched.delete(f);
    }
    // MIDWINTER LIGHTS: the season's table candles (tableCandles3d.ts) follow the same count, by their own order.
    const mw = this.h.scene.getObjectByName('midwinter-table-candles');
    if (mw) {
      const n = mw.children.length;
      const on = candlesLit(n, open, elapsedS, reduced);
      mw.children.forEach((c, i) => (c.visible = i < on));
    }
  }

  private restoreFlames(): void {
    for (const [f, k] of this.touched) {
      f.base = k.base;
      f.mesh.visible = k.visible;
    }
    this.touched.clear();
    const mw = this.h.scene.getObjectByName('midwinter-table-candles');
    if (mw) for (const c of mw.children) c.visible = true;
    this.flameCount = -1;
  }

  /** Empties the upturned chairs' batch (its merged geometry is its own). */
  private clearUp(): void {
    this.up.traverse((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.dispose());
    this.up.clear();
  }

  private chairsUpNow(items: readonly FurnitureItem[]): void {
    this.clearUp();
    const chairs = items.filter(isLoneChair).map((i) => ({ uid: i.uid, ...(this.h.room.centreOf(i.uid) ?? { x: i.x, y: i.y }) }));
    const tables = items.filter(isTable).flatMap((i) => {
      const c = this.h.room.centreOf(i.uid);
      const t = getFurnitureType(i.typeId);
      if (!c || !t) return [];
      const turned = i.facing === 'left' || i.facing === 'right';
      return [{ uid: i.uid, x: c.x, y: c.y, w: turned ? t.d : t.w, d: turned ? t.w : t.d }];
    });
    const spots = chairSpots(chairs, tables);
    if (spots.length === 0) return;
    const byUid = new Map(items.map((i) => [i.uid, i]));
    for (const s of spots) {
      const chair = byUid.get(s.chairUid)!;
      const table = byUid.get(s.tableUid)!;
      const t = getFurnitureType(chair.typeId)!;
      const holder = new THREE.Group();
      const model = furnitureModel(chair.typeId, t.w, t.d);
      model.rotation.x = Math.PI; // upside down: the seat on the table, the legs up, the back over the edge
      model.position.y = seatHeight(chair.typeId) ?? 0.5;
      holder.add(model);
      holder.rotation.y = s.yaw;
      holder.position.set(s.x / U, SURFACE_Y[table.typeId] ?? 0.82, s.y / U);
      this.up.add(holder);
    }
    mergeStatic(this.up, { lite: true });
    this.up.traverse((o) => ((o as THREE.Mesh).raycast = () => {}));
    this.hidingChairs = true;
    this.h.room.setHidden(new Set(spots.map((s) => s.chairUid)));
  }

  private chairsDown(): void {
    this.clearUp();
    if (this.hidingChairs) {
      this.hidingChairs = false;
      this.h.room.setHidden(new Set());
    }
    this.upKey = '';
  }

  /** E2E / tests: the jar, the upturned chairs and the veil. */
  get parts(): { jar: THREE.Group; up: THREE.Group; veil: HTMLDivElement } {
    return { jar: this.jar, up: this.up, veil: this.veil };
  }
}
