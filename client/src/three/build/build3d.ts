// BUILD MODE and PLACING in 3D (like game/placing.ts + the build parts of game/pointerInput.ts in 2D). The 2D HTML bars are reused:
// the Build button (ui/buildMode, B, Escape), the place bar (Place / Rotate / Cancel, Enter / R / Escape) and the item menu
// (Rotate, Done, Pick up). Every change is a GameAPI call (placeItem, moveItem, rotateItem, pickUpItem); the shared placing rules plan the ghost.
// Pointer: while placing, a press on the ghost drags it (it follows the finger), a tap moves it there. In build mode a press on an item
// drags it (moving it), a tap selects it (item menu), a tap on the floor moves the selected item there. Taps never walk in build mode.
// Wall items aim at the back walls; when those are cut away the room turns to a view where they show (docs/PLAN-3D-BUILD.md risk 2).
import { U } from '../kit.ts';
import * as THREE from 'three';
import { canPickUp, fitsRoomKind, getFurnitureType, nextInventoryUid, type FurnitureItem, type ItemsResult, type Point, type Room } from '@pixel-hotel/shared';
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
import { AlignGuides3d, alignGuides, wallCentreAt } from './alignGuides3d.ts';
import { createPiecesList } from './piecesList3d.ts';
import { seatLineFor } from './seatLine.ts';
import { AisleTint3d, aislePlan } from './aisleTint3d.ts';
import { SeatGlow3d } from '../tavern/seatGlow3d.ts';
import { glowSeats } from '../tavern/seatGlowPlan.ts';
import { askGoSquare, squareEnabled } from '../square/squareFlag.ts';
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
  /** Moves the view by a screen offset (CSS px), as a drag would (the Pieces list eases the camera to a piece). */
  pan(dx: number, dy: number): void;
  /** The screen rectangle the HUD leaves for the room (CSS px). */
  freeRect(): { x: number; y: number; w: number; h: number };
  /** AF5: a piece was just placed from the bag (not moved): the world point (units) at its foot for a dust puff. Optional. */
  placed?(foot: { x: number; z: number }): void;
}

export function setupBuild3d(h: Build3dHooks) {
  const { api, view, toast } = h;
  let all: FurnitureItem[] = [];
  const grid = new Grid3d(h.scene);
  const mark = new SelectMark3d(h.scene);
  const glow = new SeatGlow3d(h.scene);
  const guides = new AlignGuides3d(h.scene);
  const aisle = new AisleTint3d(h.scene); // D-TR14: faint red cells where guest routes pinch (advice only)
  let aisleSaid: string | null = null;
  grid.setRoom(view.room);

  const apply = (next: ItemsResult): boolean => {
    if (!next) return false;
    all = next;
    h.itemsChanged(next);
    pieces.refresh();
    syncAids();
    if (menu.uid !== null) showActions(menu.uid);
    return true;
  };

  // H3 Pieces list: a tap on a row eases the camera to the piece and selects it.
  let focus: { uid: number; until: number } | null = null;
  const pieces = createPiecesList(h.ui, {
    // CS4: with the castle square on, a quiet "More at the square" link (build mode ends first).
    ...(squareEnabled()
      ? {
          toSquare: () => {
            build.set(false);
            askGoSquare();
          },
        }
      : {}),
    room: () => view.room,
    items: () => all,
    select: (uid) => {
      if (!view.item(uid)) return;
      placer.cancel();
      selectItem(uid);
      focus = { uid, until: performance.now() + 1600 };
    },
  });

  const placer = new Placer3d(h.scene, {
    room: () => view.room,
    items: () => all,
    commit: async (s, snap) => {
      if (s.uid === null) return false;
      const at = { center: s.center, facing: s.facing, snap };
      const ok = apply(s.origin ? await api.moveItem(s.uid, at) : await api.placeItem(s.uid, at));
      if (ok && !s.origin) {
        const c = view.centreOf(s.uid);
        if (c) h.placed?.({ x: c.x / U, z: c.y / U });
      }
      return ok;
    },
    changed: () => {
      view.setHidden(placer.hiddenUids());
      syncAids();
      // K1 seat comfort: while a decor ghost is placed in the tavern, the seats it would make comfier glow.
      glow.set(glowSeats(view.room, all, placer.ghostItem(), placer.moving ? placer.uid : null));
    },
  });

  const syncAids = (): void => {
    // H3: the faint lines where the ghost lines up with a neighbour or the room's centre.
    const plan = placer.planned;
    guides.set(placer.active && plan && placer.typeId ? alignGuides(view.room, all, { typeId: placer.typeId, uid: placer.uid, plan }) : []);
    grid.visible = build.on || placer.active;
    // D-TR14 aisle check: faint red cells + ONE toast line when the problem is new; never refuses a placement.
    const ap = build.on || placer.active ? aislePlan(view.room, all, placer.ghostItem(), placer.moving ? placer.uid : null) : { cells: [], line: null };
    aisle.set(ap.cells);
    if (ap.line && ap.line !== aisleSaid) toast(ap.line);
    aisleSaid = ap.line;
    h.setPlacing(placer.active);
  };

  const build = createBuildMode(h.ui, {
    onChange: (on) => {
      if (!on) {
        placer.cancel();
        menu.close();
        focus = null;
      }
      pieces.setBuild(on);
      syncAids();
    },
    escapeTaken: () => h.panelOpen() || placer.active || menu.uid !== null || pieces.open,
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
    onDuplicate: (uid) => {
      const it = view.item(uid);
      if (!it) return;
      if (nextInventoryUid(all, it.typeId) === null) return void toast(`None in bag: no spare ${getFurnitureType(it.typeId).name}.`);
      startPlacing(it.typeId); // closes the menu; the ghost is a copy to put where you like
    },
    onAlign: (uid) => {
      const it = view.item(uid);
      if (!it) return;
      const c = wallCentreAt(view.room, it);
      if (!c) return void toast('Already in the middle of the wall.');
      void api.moveItem(uid, { center: c, facing: it.facing, snap: true }).then((next) => apply(next) || toast('Something is in the way in the middle.'));
    },
    docked: true,
  });

  /** The helper buttons of the item menu for this piece (Copy: greyed when the bag has none of the type; Centre: wall items). */
  function showActions(uid: number): void {
    const it = view.item(uid);
    if (!it) return;
    menu.setActions({ duplicate: nextInventoryUid(all, it.typeId) === null ? 'dim' : 'on', align: getFurnitureType(it.typeId).wall === true });
  }

  /** Selects a placed piece: the item menu opens for it (and the seat line of a tavern seat). */
  function selectItem(uid: number): void {
    const item = view.item(uid);
    if (!item) return;
    menu.open(item.uid, getFurnitureType(item.typeId), canPickUp(item, all));
    showActions(uid);
    const seatLine = seatLineFor(view.room, all, item.uid); // K1: "Cosy: 9. Lovely at 16"
    if (seatLine) toast(seatLine);
  }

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
      pieces.refresh();
    },
    /** A new room: nothing is being placed or selected any more. */
    setRoom(room: Room) {
      placer.cancel();
      menu.close();
      pieces.close();
      focus = null;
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
        selectItem(d.uid);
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
      // H3: the camera eases to the piece the Pieces list picked (stops at once when a ghost is placed).
      if (focus) {
        const top = placer.active ? null : view.topOf(focus.uid);
        if (!top || performance.now() > focus.until) focus = null;
        else {
          const sp = h.toScreen(top);
          const f = h.freeRect();
          const dx = f.x + f.w / 2 - sp.x;
          const dy = f.y + f.h / 2 + 24 - sp.y;
          if (Math.hypot(dx, dy) < 3) focus = null;
          else h.pan(dx * 0.2, dy * 0.2);
        }
      }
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
