// BUILD MODE and PLACING in 3D (like game/placing.ts + the build parts of game/pointerInput.ts in 2D). The 2D HTML bars are reused:
// the Build button (ui/buildMode, B, Escape), the place bar (Place / Rotate / Cancel, Enter / R / Escape) and the item menu
// (Rotate, Done, Pick up). Every change is a GameAPI call (placeItem, moveItem, rotateItem, pickUpItem); the shared placing rules plan the ghost.
// Pointer: while placing, a press on the ghost drags it (it follows the finger), a tap moves it there. In build mode a press on an item
// drags it (moving it), a tap selects it (item menu), a tap on the floor moves the selected item there. Taps never walk in build mode.
// Wall items aim at the back walls; when those are cut away the room turns to a view where they show (docs/PLAN-3D-BUILD.md risk 2).
import * as THREE from 'three';
import { canPickUp, fitsRoomKind, getFurnitureType, type FurnitureItem, type ItemsResult, type Point, type Room } from '@pixel-hotel/shared';
import { createBuildMode } from '../../ui/buildMode.ts';
import { createItemMenu } from '../../ui/itemMenu.ts';
import { createPlaceBar } from '../../ui/placeBar.ts';
import type { Toast } from '../../ui/toast.ts';
import type { GameAPI } from '@pixel-hotel/shared';
import type { Screen } from '../core/input.ts';
import { screenRectOf, type RoomView3d } from '../room/roomView.ts';
import { wallCentreFromHit, bandOf } from '../room/itemPose.ts';
import { Grid3d } from './grid3d.ts';
import { Placer3d } from './placer3d.ts';
import { seatLineFor } from './seatLine.ts';
import { SeatGlow3d } from '../tavern/seatGlow3d.ts';
import { glowSeats } from '../tavern/seatGlowPlan.ts';
import { SelectMark3d } from './selectMark3d.ts';
import './build3d.css';

/** A press this far (CSS px) from the ghost's screen box still grabs it. */
const GRAB_MARGIN_PX = 24;
const MOVE_PX = 8;

export interface Build3dHooks {
  api: GameAPI;
  scene: THREE.Scene;
  ui: HTMLElement;
  view: RoomView3d;
  toast: Toast;
  rayAt(s: Screen): THREE.Raycaster;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** The screen centre's ground point, world px (where a new ghost starts). */
  viewCentre(): Point;
  /** Turn the room so the back walls show (wall items). */
  showBackWalls(): void;
  /** The items changed (the GameAPI answered): redraw the room, the bag, the tavern. */
  itemsChanged(items: FurnitureItem[]): void;
  /** Hide the hotbar while placing. */
  setPlacing(on: boolean): void;
  /** True while Escape belongs to an open panel. */
  panelOpen(): boolean;
}

export function setupBuild3d(h: Build3dHooks) {
  const { api, view, toast } = h;
  let all: FurnitureItem[] = [];
  const grid = new Grid3d(h.scene);
  const mark = new SelectMark3d(h.scene);
  const glow = new SeatGlow3d(h.scene);
  grid.setRoom(view.room);

  const apply = (next: ItemsResult): boolean => {
    if (!next) return false;
    all = next;
    h.itemsChanged(next);
    return true;
  };

  const placer = new Placer3d(h.scene, {
    room: () => view.room,
    items: () => all,
    commit: async (s, snap) => {
      if (s.uid === null) return false;
      const at = { center: s.center, facing: s.facing, snap };
      return apply(s.origin ? await api.moveItem(s.uid, at) : await api.placeItem(s.uid, at));
    },
    changed: () => {
      view.setHidden(placer.hiddenUids());
      syncAids();
      // K1 seat comfort: while a decor ghost is placed in the tavern, the seats it would make comfier glow.
      glow.set(glowSeats(view.room, all, placer.ghostItem(), placer.moving ? placer.uid : null));
    },
  });

  const syncAids = (): void => {
    grid.visible = build.on || placer.active;
    h.setPlacing(placer.active);
  };

  const build = createBuildMode(h.ui, {
    onChange: (on) => {
      if (!on) {
        placer.cancel();
        menu.close();
      }
      syncAids();
    },
    escapeTaken: () => h.panelOpen() || placer.active || menu.uid !== null,
  });

  const placeBar = createPlaceBar(h.ui, {
    onPlace: () =>
      void placer.place().then((ok) => {
        if (!ok && placer.active && !placer.valid) toast('It does not fit there.');
      }),
    onRotate: () => placer.rotate(),
    onCancel: () => placer.cancel(),
    docked: true, // RUN 3D-1 #12: at the bottom edge with words, not over the room
  });
  const menu = createItemMenu(h.ui, {
    onRotate: (uid) => void api.rotateItem(uid).then((next) => apply(next) || toast('It cannot turn there.')),
    onPickUp: (uid) => {
      menu.close();
      void api.pickUpItem(uid).then((next) => (apply(next) ? toast('Back in your bag.') : toast('That cannot be picked up now.')));
    },
    docked: true,
  });

  /** Where the pointer aims a ghost of this type: the back wall (wall items), a surface top (items that sit on one), else the ground. */
  const aim = (s: Screen, typeId: string, except: ReadonlySet<number>): Point | null => {
    const ray = h.rayAt(s);
    const type = getFurnitureType(typeId);
    if (type.wall) {
      const w = view.wallPoint(ray);
      return w ? wallCentreFromHit(w.band, w.x, w.h) : null;
    }
    if (type.onSurface || type.freeOnSurface) {
      const top = view.surfacePoint(ray, except);
      if (top) return top;
    }
    return view.groundPoint(ray);
  };

  /** Starts placing a bag item of this type (from the hotbar, the bag or a first purchase). */
  const startPlacing = (typeId: string): boolean => {
    const type = getFurnitureType(typeId);
    if (!fitsRoomKind(type, view.room)) {
      toast(`${type.name} cannot go in this room.`);
      return false;
    }
    menu.close();
    let at = h.viewCentre();
    if (type.wall) {
      if (!view.backWallsShow) h.showBackWalls();
      const band = bandOf(view.room, at);
      if (band) at = { x: Math.min(band.x + band.w - type.w / 2, Math.max(band.x + type.w / 2, at.x)), y: band.y + band.h / 2 };
    }
    if (!placer.startNew(typeId, at)) {
      toast(`No ${type.name} left in the bag.`);
      return false;
    }
    build.set(true);
    return true;
  };

  /** A press: the drag that is going on (null = the press is not ours). */
  let drag: { from: Screen; uid: number | null; moved: boolean; offset: Point; typeId: string } | null = null;

  const startMoveAim = (s: Screen): Point => {
    const c = placer.center;
    const typeId = placer.typeId;
    const p = typeId ? aim(s, typeId, placer.hiddenUids()) : null;
    return c && p ? { x: c.x - p.x, y: c.y - p.y } : { x: 0, y: 0 };
  };

  const ghostHit = (s: Screen): boolean => {
    const o = placer.object;
    const r = o ? screenRectOf(o, h.toScreen) : null;
    return !!r && s.x >= r.x - GRAB_MARGIN_PX && s.x <= r.x + r.w + GRAB_MARGIN_PX && s.y >= r.y - GRAB_MARGIN_PX && s.y <= r.y + r.h + GRAB_MARGIN_PX;
  };

  const followTo = (s: Screen): void => {
    if (!drag) return;
    const p = aim(s, drag.typeId, placer.hiddenUids());
    if (p) placer.moveTo({ x: p.x + drag.offset.x, y: p.y + drag.offset.y });
  };

  return {
    build,
    placer,
    grid,
    menu,
    startPlacing,
    /** The items as the GameAPI last returned them (placed and in the bag). */
    setItems(items: FurnitureItem[]) {
      all = items;
    },
    /** A new room: nothing is being placed or selected any more. */
    setRoom(room: Room) {
      placer.cancel();
      menu.close();
      grid.setRoom(room);
    },
    /** True while taps and presses belong to building (no walking). */
    get busy(): boolean {
      return build.on || placer.active;
    },
    /** A press went down; true = it is ours (a ghost or item drag). */
    press(s: Screen): boolean {
      if (placer.active && ghostHit(s)) {
        drag = { from: s, uid: null, moved: false, offset: startMoveAim(s), typeId: placer.typeId! };
        return true;
      }
      if (build.on && !placer.active) {
        const item = view.pick(h.rayAt(s));
        if (item) {
          drag = { from: s, uid: item.uid, moved: false, offset: { x: 0, y: 0 }, typeId: item.typeId };
          return true;
        }
      }
      return false;
    },
    move(s: Screen) {
      if (!drag) return;
      if (!drag.moved && Math.hypot(s.x - drag.from.x, s.y - drag.from.y) < MOVE_PX) return;
      if (!drag.moved && drag.uid !== null) {
        // Build mode: the item starts moving with the finger.
        menu.close();
        if (!placer.startMove(drag.uid)) return void (drag = null);
        drag.offset = startMoveAim(drag.from);
      }
      drag.moved = true;
      followTo(s);
    },
    release(_s: Screen, tap: boolean) {
      const d = drag;
      drag = null;
      if (!d) return;
      if (d.uid !== null && !d.moved) {
        if (!tap) return;
        // A tap on an item selects it.
        const item = view.item(d.uid);
        if (item) menu.open(item.uid, getFurnitureType(item.typeId), canPickUp(item, all));
        const seatLine = item ? seatLineFor(view.room, all, item.uid) : null; // K1: "Cosy: 9. Lovely at 16"
        if (seatLine) toast(seatLine);
        return;
      }
      if (d.uid !== null && d.moved) {
        // A dragged item goes down where it is let go, or back where it stood.
        if (placer.valid) void placer.place();
        else {
          placer.cancel();
          toast('It does not fit there: it stays where it was.');
        }
      }
    },
    /** A tap that nothing claimed; true = building used it (never walks while building). */
    tap(s: Screen): boolean {
      if (placer.active) {
        const p = aim(s, placer.typeId!, placer.hiddenUids());
        if (p) placer.moveTo(p);
        return true;
      }
      if (!build.on) return false;
      const sel = menu.uid;
      if (sel !== null) {
        const item = view.item(sel);
        const p = item ? aim(s, item.typeId, new Set([sel])) : null;
        menu.close();
        // A tap on a free spot moves the selected item there (it lands only when it fits).
        if (item && p) {
          placer.startMove(sel);
          placer.moveTo(p);
          void placer.place().then((ok) => {
            if (!ok) {
              placer.cancel();
              toast('It does not fit there.');
            }
          });
        }
      }
      return true;
    },
    /** Every frame: the bars follow the ghost or the selected item. */
    update() {
      const ghost = placer.object;
      glow.update(performance.now() / 1000);
      placeBar.update(ghost ? screenRectOf(ghost, h.toScreen) : null, placer.valid);
      const sel = menu.uid === null ? undefined : view.model(menu.uid);
      menu.follow(sel ? screenRectOf(sel, h.toScreen) : null);
      // The selected item shows a calm ring (none while it is being moved: then the ghost shows).
      const selItem = menu.uid === null ? undefined : view.item(menu.uid);
      mark.update(build.on && !placer.active && sel ? sel : null, selItem ? getFurnitureType(selItem.typeId).wall === true : false, performance.now() / 1000);
    },
  };
}

export type Build3d = ReturnType<typeof setupBuild3d>;
