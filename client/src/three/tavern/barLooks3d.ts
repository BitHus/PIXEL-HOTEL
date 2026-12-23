// 3D bar looks (RESEARCH-VISUAL VS 16): the fill level of each tap shown on its stand (a glass tube in the drink's colour), and a row of
// bottles on the back edge of the bar that grows with the drinks on the menu. Pure looks: the data comes from the tavern view and the
// menu rows; the meshes follow the stand and bar pieces (position, facing) and are rebuilt when those move or the numbers change.
import * as THREE from 'three';
import { isDrinkId, TAP_SLOTS, type FurnitureItem, type MaterialId, type MenuRowView, type TavernView } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { itemColor } from '../core/itemColor.ts';
import { mat, U } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { bottleDrinks, tapFill } from './tavernLooks.ts';

const TUBE_H = 0.31;
/** 24 DEC (build list 61): a finger fatter, and an empty one stands dark, so full and dry differ from across the room. */
const TUBE_R = 0.066;
const TAP_X = [-0.22, 0.22];
const BAR_TYPES = new Set(['bar', 'counter', 'counter_ext']);
// OP-4 (owner 17 Dec): the dark navy tubes read as two black posts (or glasses) in front of the stand; light see-through glass, slimmer,
// so they read as the level gauges they are (the drink colour inside shows how full each tap is).
const glassMat = new THREE.MeshStandardMaterial({ color: 0xc0cbdc, roughness: 0.2, transparent: true, opacity: 0.42, depthWrite: false });
const dryMat = new THREE.MeshStandardMaterial({ color: 0x3a4466, roughness: 0.4, transparent: true, opacity: 0.8 });
const fillMats = new Map<string, THREE.MeshStandardMaterial>();
const fillMat = (drink: MaterialId): THREE.MeshStandardMaterial => {
  let m = fillMats.get(drink);
  if (!m) {
    const c = new THREE.Color(itemColor(drink));
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, emissive: c, emissiveIntensity: 0.25 });
    fillMats.set(drink, m);
  }
  return m;
};

/** Bottle glass: the drink's colour lifted toward cream so a dark drink (root ale) still reads against the dark floor behind the bar. */
const bottleMats = new Map<string, THREE.MeshStandardMaterial>();
const bottleMat = (drink: MaterialId): THREE.MeshStandardMaterial => {
  let m = bottleMats.get(drink);
  if (!m) {
    const c = new THREE.Color(itemColor(drink)).lerp(new THREE.Color(0xf6ca9f), 0.4);
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, emissive: c, emissiveIntensity: 0.2 });
    bottleMats.set(drink, m);
  }
  return m;
};

export class BarLooks3d {
  private readonly group = new THREE.Group();
  private key = '';

  constructor(
    scene: THREE.Scene,
    private readonly room: RoomView3d,
  ) {
    scene.add(this.group);
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
    if (!on) this.clear();
  }

  clear(): void {
    this.group.clear();
    this.key = '';
  }

  /** Rebuilds when what shows changed (tap levels and drinks, the menu's ON drinks, where the stands and bar pieces are). */
  sync(view: Pick<TavernView, 'taps'>, rows: readonly MenuRowView[]): void {
    const items = this.room.items;
    const stands = items.filter((i) => i.typeId === 'tap_stand');
    const bars = items.filter((i) => BAR_TYPES.has(i.typeId)).sort((a, b) => a.x - b.x || a.y - b.y || a.uid - b.uid);
    const bottles = bottleDrinks(rows, isDrinkId, bars.length);
    const key = JSON.stringify([
      stands.map((s) => [s.uid, s.x, s.y, s.facing, s.onItemUid, [0, 1].map((n) => { const f = tapFill(view.taps, s.uid, n); return [f.drink, Math.round(f.frac * 24)]; })]),
      bars.map((b) => [b.uid, b.x, b.y, b.facing]),
      bottles,
    ]);
    if (key === this.key) return;
    this.key = key;
    this.group.clear();
    for (const s of stands) this.addGauges(s, view);
    this.addBottles(bars, bottles);
  }

  /** A group at an item's footprint centre, turned like the item (children use the model's own coordinates), base on `y`. */
  private frame(item: FurnitureItem, y: number): THREE.Group | null {
    const c = this.room.centreOf(item.uid);
    if (!c) return null;
    const g = new THREE.Group();
    g.position.set(c.x / U, y, c.y / U);
    g.rotation.y = YAW[item.facing];
    this.group.add(g);
    return g;
  }

  private surfaceOf(item: FurnitureItem): number {
    const under = item.onItemUid === null ? undefined : this.room.items.find((i) => i.uid === item.onItemUid);
    return under ? (SURFACE_Y[under.typeId] ?? 1.12) : 0;
  }

  /** Two glass tubes on the front of the stand's base plate, one under each tap: the drink's colour up to the mug count. */
  private addGauges(stand: FurnitureItem, view: Pick<TavernView, 'taps'>): void {
    const g = this.frame(stand, this.surfaceOf(stand));
    if (!g) return;
    for (let slot = 0; slot < TAP_SLOTS; slot++) {
      const x = TAP_X[slot] ?? 0;
      const { frac, drink } = tapFill(view.taps, stand.uid, slot);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(TUBE_R, TUBE_R, TUBE_H, 12), drink && frac > 0 ? glassMat : dryMat);
      tube.position.set(x, 0.07 + TUBE_H / 2, 0.17);
      g.add(tube);
      if (!drink || frac <= 0) continue;
      const h = Math.max(0.025, (TUBE_H - 0.03) * frac);
      const fill = new THREE.Mesh(new THREE.CylinderGeometry(TUBE_R - 0.01, TUBE_R - 0.01, h, 12), fillMat(drink));
      fill.position.set(x, 0.085 + h / 2, 0.17);
      g.add(fill);
      // AF4: a cream foam cap on the amber level (it sinks with the mug count).
      const foam = new THREE.Mesh(new THREE.CylinderGeometry(TUBE_R - 0.008, TUBE_R - 0.008, 0.025, 12), mat('cream'));
      foam.position.set(x, 0.085 + h + 0.0125, 0.17);
      g.add(foam);
    }
  }

  /** One bottle per ON drink along the bar's back edge (the staff side) on a low oak shelf: 3 slots per piece, filled from the far end so they stand away from the register. */
  private addBottles(bars: FurnitureItem[], drinks: MaterialId[]): void {
    const total = bars.length * 3;
    const shelved = new Set<number>();
    drinks.forEach((drink, i) => {
      const j = total - 1 - i;
      const bar = bars[Math.floor(j / 3)];
      if (!bar) return;
      const g = this.frame(bar, SURFACE_Y[bar.typeId] ?? 1.12);
      if (!g) return;
      if (!shelved.has(bar.uid)) {
        shelved.add(bar.uid);
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.16), mat('oak'));
        shelf.position.set(0, 0.025, -0.4);
        g.add(shelf);
      }
      const x = -0.3 + 0.3 * (j % 3);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.26, 8), bottleMat(drink));
      body.position.set(x, 0.18, -0.4);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.12, 8), bottleMat(drink));
      neck.position.set(x, 0.37, -0.4);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8), mat('cream'));
      cork.position.set(x, 0.45, -0.4);
      g.add(body, neck, cork);
    });
  }
}
