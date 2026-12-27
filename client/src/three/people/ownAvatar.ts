// 3D: the player's own avatar. It walks the paths the GameAPI returns (walk, sit, the tavern errand 'walk' events) and holds
// the waiter's tray (the mugs and dishes of TavernView.tray) with both arms forward. Nothing here decides where it may go.
import * as THREE from 'three';
import type { AvatarLook, DrinkId, FoodId, MaterialId, Point } from '@pixel-hotel/shared';
import { HOTEL_WALK_SPEED, LEVEL_LIFT_TAU_MS } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { U } from '../kit.ts';
import { trayModel } from '../room/itemModel.ts';
import { fillTray } from '../tavern/carryModels3d.ts';
import { lookOf } from './look3d.ts';
import { trayAt } from './blocky/proportions.ts';
import { reducedMotion } from '../kit.ts';
import { GLIDE_PX, routeLeft, stepGait, trimRoute } from './gait.ts';

/** How long the ring of a no-walk tap shows (ms). */
const MARK_MS = 450;

export class OwnAvatar3d {
  private markTimer = 0;
  readonly c: Character;
  private readonly tray = new THREE.Group();
  // A fresh batch stays in the bag until arrival. A guest order always owns the tray first.
  private delivery: { item: FoodId | DrinkId; route: readonly Point[] } | null = null;
  private trayKey = '';
  private readonly ring: THREE.Mesh;
  private look: AvatarLook;
  private aproned = true;
  /** The tray the tavern holds (kept while a mine or crypt run hides it). */
  private trayItems: MaterialId[] = [];
  /** A dungeon or mine run: the tray is hidden, the arms are free (the tavern state is kept). */
  private runMode = false;

  constructor(scene: THREE.Scene, look: AvatarLook, at: Point) {
    this.look = look;
    this.c = new Character(lookOf(look, true), at, HOTEL_WALK_SPEED, 0);
    scene.add(this.c.root);
    // Held in both hands in front of the chest (Character.carry puts the arms there).
    this.tray.position.set(0, trayAt().y, trayAt().z);
    this.tray.visible = false;
    this.tray.add(trayModel());
    this.c.root.add(this.tray);
    // The walk-target ring on the goal (fades on arrival).
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 24), new THREE.MeshBasicMaterial({ color: 0xfee761, transparent: true, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    scene.add(this.ring);
  }

  get pos(): Point {
    return this.c.pos;
  }

  /** A new look (character maker, Avatar panel): the figure is rebuilt in place. */
  setLook(look: AvatarLook): void {
    this.look = look;
    this.c.setLook(lookOf(look, this.aproned));
  }

  /** The waiter's waist apron on (tavern, home) or off (crypt and mine runs: it read as a pale card at the hip, RUN 3D-3 #16). */
  setApron(on: boolean): void {
    if (on === this.aproned) return;
    this.aproned = on;
    this.c.setLook(lookOf(this.look, on));
  }

  /** Walks a path from the API (it starts at the avatar); `arrive` runs at the end. */
  follow(path: readonly Point[], arrive: (() => void) | null = null, ring = false, item?: FoodId | DrinkId): void {
    if (path.length === 0) return;
    this.endDelivery();
    const end = path[path.length - 1]!;
    this.ring.position.set(end.x / U, 0.03 + (this.stepY?.(end) ?? 0), end.y / U);
    this.ring.visible = ring && path.length > 1;
    this.c.walk([this.c.pos, ...path.slice(1)], () => {
      this.ring.visible = false;
      this.endDelivery();
      arrive?.();
    });
    if (item && this.c.walking) {
      this.delivery = { item, route: this.c.route };
      this.applyTray();
    }
  }

  /** The stick let go: a short glide along the path already checked, then still. Returns where it will stand (for GameAPI.stopWalk). */
  glideStop(): Point {
    const cut = this.runMode || reducedMotion() ? [] : trimRoute(this.c.pos, this.c.route, GLIDE_PX * this.c.gait);
    if (cut.length === 0) this.c.stop();
    else this.c.walk([this.c.pos, ...cut]);
    return { ...(cut.at(-1) ?? this.c.pos) };
  }

  /** 3D STICK IN ROOMS: a tap on empty floor with 'Move with: Joystick' only flashes the ring there (no walk). */
  mark(at: Point): void {
    this.ring.position.set(at.x / U, 0.03 + (this.stepY?.(at) ?? 0), at.y / U);
    this.ring.visible = true;
    window.clearTimeout(this.markTimer);
    this.markTimer = window.setTimeout(() => {
      if (!this.c.walking) this.ring.visible = false;
    }, MARK_MS);
  }

  sit(at: Point, yaw: number, seatY?: number): void {
    this.ring.visible = false;
    this.c.sit(at, yaw, seatY);
  }

  /** MI-1: lies in a bed (a 'lie' seat): `at` = the middle of the body, head toward yaw + pi, bedY = the mattress top. */
  lie(at: Point, yaw: number, bedY?: number): void {
    this.ring.visible = false;
    this.c.lie(at, yaw, bedY);
  }

  /** The tray in the hands: up to TRAY_MAX mugs or dishes (empty = hands free). Hidden during a run (setRunMode). */
  setTray(items: readonly MaterialId[]): void {
    this.trayItems = [...items];
    this.applyTray();
  }

  get carryingBatch(): boolean {
    return this.delivery !== null && this.trayItems.length === 0;
  }

  private endDelivery(): void {
    if (!this.delivery) return;
    this.delivery = null;
    this.applyTray();
  }

  private applyTray(): void {
    const items = this.trayItems.length || !this.delivery ? this.trayItems : [this.delivery.item];
    const key = items.join(',');
    if (key !== this.trayKey) {
      this.trayKey = key;
      fillTray(this.tray, items);
    }
    const show = !this.runMode && items.length > 0;
    this.tray.visible = show;
    this.c.carry(show);
  }

  /** D22 hook: the tray group (tavern/pitcher3d.ts puts the pitcher jug on its tray model). */
  get trayGroup(): THREE.Group {
    return this.tray;
  }

  /** A mine or crypt run: on hides the tray and frees the arms; off brings back the tavern's tray. */
  setRunMode(on: boolean): void {
    if (on === this.runMode) return;
    if (on) this.delivery = null;
    this.c.gait = 1; // the land updates the figure without update() below
    this.runMode = on;
    if (on) this.c.groundY = 0;
    this.applyTray();
  }

  /** ST3 / STYLE 7: the ground height (world units) under a room point in world px (blocks, stair ramps); null = flat floor. */
  ground: ((p: Point) => number) | null = null;
  /** Decorative floor lift for both the walk marker and the standing avatar. */
  stepY: ((p: Point) => number) | null = null;

  update(dt: number, t: number): void {
    // A replacement path or a stop cancels the arrival callback.
    if (this.delivery && this.c.route !== this.delivery.route) this.endDelivery();
    // The figure rises onto block stacks and walks up stair ramps; a full-block step eases instead of jumping.
    // The mine and the crypt have a flat floor of their own: the heights of the place outside do not count there.
    const target = this.runMode || this.c.seated || this.c.lying ? 0 : (this.ground?.(this.c.pos) || this.stepY?.(this.c.pos) || 0);
    const k = 1 - Math.exp(-(dt * 1000) / LEVEL_LIFT_TAU_MS);
    const y = this.c.groundY + (target - this.c.groundY) * k;
    this.c.groundY = Math.abs(target - y) < 0.002 ? target : y;
    // A run drives the figure itself (it only places it here).
    this.c.gait = this.runMode ? 1 : stepGait(this.c.gait, routeLeft(this.c.pos, this.c.route), dt);
    this.c.update(dt, t);
    this.tray.position.set(0, trayAt().y + this.c.bob, trayAt().z); // it rides in the hands
    if (this.ring.visible) this.ring.scale.setScalar(1 + Math.sin(t * 8) * 0.12);
  }
}
