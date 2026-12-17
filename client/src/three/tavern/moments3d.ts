// D26 TAVERN MOMENTS in 3D (ROADMAP D26, IDEAS-14DEC A12 + A8; rules of the moment in moments.ts). LOOK ONLY: no rule, no save, no money.
// CLOSING (the OPEN sign turns Closed): a soft veil dims the room (the HUD stays bright: the veil is the first child of the UI layer), the
// candles go out and fires dim. The jar by the register fills a step per tip this session and rings empty when you close. Reduced motion: every change at once, no pop.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getFurnitureType, type FurnitureItem, type PaletteName, type TavernClientEvent } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { flameGeometry } from '../fx/flame3d.ts';
import { flames, hex, reducedMotion, U, mat, type Flame } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { CANDLE_SIZE_MAX, CLOSED_FIRE, candleOrder, candlesLit, isTip, jarLevel, veilStep } from './moments.ts';

/** The tip jar (world units): radius, height of the glass, the coin column's inset. */
const JAR_R = 0.085;
const JAR_H = 0.2;
const COIN_R = 0.07;
/** The few coins that always lie on the jar's floor, and the oak foot under the glass (world units high). */
const JAR_SEED_H = 0.018;
const JAR_FOOT_H = 0.022;

/** One part of the jar in its own colour and alpha (palette colour, so the jar stays in Endesga 32). */
function tinted(g: THREE.BufferGeometry, name: PaletteName, alpha: number): THREE.BufferGeometry {
  const c = new THREE.Color(hex(name));
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b, alpha], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  g.deleteAttribute('uv');
  return g;
}

/** OP-4: the tip jar as ONE geometry: see-through glass (white, alpha 0.3) on an oak foot, a brass rim, a twine band and a brass tag (~110 tris). */
function jarGeometry(): THREE.BufferGeometry {
  const glass = tinted(new THREE.CylinderGeometry(JAR_R, JAR_R * 0.92, JAR_H - JAR_FOOT_H, 10, 1, true).translate(0, JAR_FOOT_H + (JAR_H - JAR_FOOT_H) / 2, 0), 'white', 0.3);
  const foot = tinted(new THREE.CylinderGeometry(JAR_R + 0.012, JAR_R + 0.016, JAR_FOOT_H, 8).translate(0, JAR_FOOT_H / 2, 0), 'oak', 1);
  const rim = tinted(new THREE.CylinderGeometry(JAR_R + 0.008, JAR_R + 0.008, 0.018, 10, 1, true).translate(0, JAR_H - 0.009, 0), 'gold', 1);
  const band = tinted(new THREE.CylinderGeometry(JAR_R * 0.99, JAR_R * 0.98, 0.024, 10, 1, true).translate(0, JAR_H * 0.6, 0), 'sand', 1);
  const tag = tinted(new THREE.BoxGeometry(0.05, 0.04, 0.008).translate(0, JAR_H * 0.53, JAR_R + 0.004), 'gold', 1);
  const all = [glass, foot, rim, band, tag].map((g) => (g.index ? g.toNonIndexed() : g));
  return mergeGeometries(all, false)!;
}
/** The jar's small hop when a tip drops in (s). */
const JAR_POP_S = 0.25;

export interface MomentsHooks {
  scene: THREE.Scene;
  room: RoomView3d;
  /** The HUD layer: the veil goes in first, under every HUD element. */
  ui: HTMLElement;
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
  /** On the way in: the veil jumps to where it belongs (nothing replays). */
  private snap = true;
  /** The flames this moment changed: their own base light and visibility, to put back. */
  private readonly touched = new Map<Flame, { base: number; visible: boolean }>();
  private candles: Flame[] = [];
  private fires: Flame[] = [];
  private flameCount = -1;

  constructor(private readonly h: MomentsHooks) {
    this.jar.name = 'tavern-tip-jar';
    // OP-4 (owner 17 Dec: "a half see-through ghost mug on the bar"): the bare glass read as a ghost mug. An oak foot, a brass rim and a
    // twine band with a small brass tag make it a TIP JAR at any zoom, all in the glass's own mesh (vertex colours with alpha: still two
    // draw calls), and a few coins always lie on its floor (a seeded jar invites tips).
    const glass = new THREE.Mesh(jarGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    glass.renderOrder = 3;
    this.coins = new THREE.Mesh(new THREE.CylinderGeometry(COIN_R, COIN_R * 0.95, 1, 10), mat('gold'));
    for (const m of [glass, this.coins]) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.raycast = () => {};
    }
    this.jar.add(this.coins, glass);
    this.jar.visible = false;
    h.scene.add(this.jar);
    this.veil = document.createElement('div');
    this.veil.className = 'tavern-veil';
    Object.assign(this.veil.style, { position: 'absolute', inset: '0', background: '#120c1e', opacity: '0', pointerEvents: 'none' } satisfies Partial<CSSStyleDeclaration>);
    this.veil.hidden = true;
    h.ui.prepend(this.veil);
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
    this.jar.visible = false;
    this.veilNow = 0;
    this.veil.style.opacity = '0';
    this.veil.hidden = true;
  }

  /** Every frame while the tavern life runs. `open` = the sign. */
  update(dt: number, t: number, open: boolean): void {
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
    // The coin column stands on the foot: always the seed coins, a step higher per tip.
    const fill = JAR_SEED_H + Math.max(0, Math.min(1, this.level)) * (JAR_H - 0.03 - JAR_FOOT_H - JAR_SEED_H);
    this.coins.scale.y = fill;
    this.coins.position.y = JAR_FOOT_H + fill / 2;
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

  get parts(): { jar: THREE.Group; veil: HTMLDivElement } {
    return { jar: this.jar, veil: this.veil };
  }
}
