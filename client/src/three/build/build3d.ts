// BUILD MODE and PLACING in 3D (like game/placing.ts + the build parts of game/pointerInput.ts in 2D). The 2D HTML bars are reused:
// the Build button (ui/buildMode, B, Escape), the place bar (Place / Rotate / Cancel, Enter / R / Escape) and the item menu
// (Rotate, Done, Pick up). Every change is a GameAPI call (placeItem, moveItem, rotateItem, pickUpItem); the shared placing rules plan the ghost.
// Pointer: while placing, a press on the ghost drags it (it follows the finger), a tap moves it there. In build mode a press on an item
// drags it (moving it), a tap selects it (item menu), a tap on the floor moves the selected item there. Taps never walk in build mode.
// THE VIEW (24 Dec, buildView.ts): one finger anywhere else drags the view, also when it starts on furniture that is not selected; hold a piece
// 300 ms (it ticks and is selected), then drag, to move it. At the screen edge a dragged piece scrolls the view along (inputRouter3d.ts).
// Wall items aim at the back walls; when those are cut away the room turns to a view where they show (docs/PLAN-3D-BUILD.md risk 2).
// FP1 (owner 4 Dec): small decor (placeFree) follows the pointer freely (4 px), rises onto any top under it, wall pieces aim at ANY wall face that shows;
// Rotate = one 15 degree step, hold = spin (holdSpin3d.ts); the Snap button (build mode) puts small decor on cell middles and quarter turns. All pointers keep the same grip.
// D21 (IDEAS E3 + E14): after a piece from the bag goes down, an 'Another one' bar (docked where the place bar was, ANOTHER_ONE_MS) starts the
// next bag copy right beside it with the same facing (shared nextCopySpot; the item menu's Copy does the same); a ghost that does not fit
// slides to the nearest spot that does (placer3d.ts + shared slideGhost) and says so once.
import { prepPreview } from './prepPreview.ts';
import { U } from '../kit.ts';
import * as THREE from 'three';
import {
  ANOTHER_ONE_MS, canPickUp, isPublicRoomId, countInInventory, fitsRoomKind, getFurnitureType, nextCopySpot, seatStartSpot, nextInventoryUid, sidePoint, WALL_BAND, wallStartSpot,
  type Bonuses, type FurnitureItem, type ItemsResult, type PlacingSession, type Point, type Room, type SideWall,
} from '@pixel-hotel/shared';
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
import { dropPiece } from './dropPiece.ts';
import { AlignGuides3d, alignGuides, wallCentreMove } from './alignGuides3d.ts';
import { createPiecesList } from './piecesList3d.ts';
import { seatLineFor } from './seatLine.ts';
import { AisleTint3d, aislePlan } from './aisleTint3d.ts';
import { TablePreview3d } from './tablePreview.ts';
import { SeatGlow3d } from '../tavern/seatGlow3d.ts';
import { glowSeats } from '../tavern/seatGlowPlan.ts';
import { askGoSquare, squareEnabled } from '../square/squareFlag.ts';
import { SelectMark3d } from './selectMark3d.ts';
import { ghostIntoView, grabAim, loadSnapGrid, saveSnapGrid } from './freeAim.ts';
import { edgeArea } from '../core/freeArea.ts';
import { dragMoves, HOLD_GRAB_MS } from './buildView.ts';
import { haptic } from '../core/haptics3d.ts';
import { holdSpin } from './holdSpin3d.ts';
import { el, setHidden } from '../../ui/dom.ts';
import { DoorMat3d, ghostOnDoorMat } from './doorMat3d.ts';
import { whyNot } from './whyNot.ts';
import './build3d.css';

/** A press this far (CSS px) from the ghost's screen box still grabs it. */
const GRAB_MARGIN_PX = 24;
const MOVE_PX = 8;
/** MED-1: how long a new ghost may pull the view to itself, and the edge it must clear inside the free view (CSS px). */
const GHOST_FOCUS_MS = 1400;
const GHOST_FOCUS_EDGE_PX = 24;

export interface Build3dHooks {
  skills(): Bonuses;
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
  /** The finger drags the view itself (a drag that began on a piece it does not move); lookEnd = it let go (the view glides on). */
  look(dx: number, dy: number): void;
  lookEnd(): void;
  /** Build mode ended: the view eases back to the player. */
  ended(): void;
  /** The press now is a mouse. */
  mouse(): boolean;
  /** The screen rectangle the HUD leaves for the room (CSS px). */
  freeRect(): { x: number; y: number; w: number; h: number };
  /** AF5: a piece was just placed from the bag (not moved): the world point (units) at its foot for a dust puff. Optional. */
  placed?(foot: { x: number; z: number }): void;
  /**
   * CLAW 10 DEC: true while the room view is NOT on screen (your land, the mine, a crypt run). Placing then would put the ghost in the hidden
   * room (an invisible ghost under the land, build mode with that room's Pieces list) and a Place would land the piece in that other room.
   */
  away?(): boolean;
  /**
   * LR1 PICK UP BLOCKS: a build-mode tap that hit no furniture tries the block under the pointer (blockPlay3d pickUpAt: common and rare
   * blocks go back to the bag whole, precious ones say why not). True = a block was under the pointer. Optional.
   */
  pickBlock?(s: Screen): boolean;
}

/** Where the pointer aims a ghost: the 2D point the placing rules want, and (FP1, wall pieces on a side or front wall) the wall side with the height of the piece's middle (px). */
interface Aim {
  p: Point;
  wall?: { side: SideWall; mid: number };
}

/** Said once when you open build mode yourself in your own room with pieces in it: nothing on screen told that a piece can be tapped. */
export const HOW_TO_CHANGE = 'Tap a piece, or hold to drag it.';
export function sayHowToChange(room: Room, items: readonly FurnitureItem[], placing: boolean): boolean {
  return !placing && room.kind === 'hotel' && !isPublicRoomId(room.id) && items.some((i) => i.roomId === room.id);
}
/** Build mode ends when the room on screen becomes another one. Pure. */
export function endsWithRoom(builtIn: number, now: number): boolean {
  return builtIn !== now;
}

/** True when a bag piece (roomId null) is missing from `known` or is known there as placed. Pure. */
export function bagItemsStale(known: readonly FurnitureItem[], bag: readonly FurnitureItem[]): boolean {
  const inBag = new Set<number>();
  for (const i of known) if (i.roomId === null) inBag.add(i.uid);
  return bag.some((i) => !inBag.has(i.uid));
}

export function setupBuild3d(h: Build3dHooks) {
  const { api, view, toast } = h;
  let all: FurnitureItem[] = [];
  // TESTER 20 DEC B #4: true while the room on screen is a public data room (negative id): nothing there is the player's to edit.
  let publicHere = isPublicRoomId(view.room.id);
  /** The room the build mode belongs to: it ends when you go into another one (endsWithRoom). */
  let builtIn = view.room.id;
  /** The one line that says how to change a piece was said (once per page). */
  let howSaid = false;
  // FP1 'Snap to grid' (device setting, default off): small decor goes to cell middles and turns by quarters, for people who want order.
  let snapGrid = loadSnapGrid();
  const snapBtn = el('button', 'snapgrid-btn');
  snapBtn.type = 'button';
  snapBtn.hidden = true;
  snapBtn.append(el('span', 'snapgrid-glyph', '▦'), el('span', 'snapgrid-word', 'Snap to grid'));
  const showSnap = (): void => {
    snapBtn.classList.toggle('on', snapGrid);
    snapBtn.setAttribute('aria-pressed', String(snapGrid));
    snapBtn.title = snapGrid ? 'Snap to grid: on. Small things go to the middle of a square.' : 'Snap to grid: off. Small things go anywhere.';
  };
  showSnap();
  snapBtn.addEventListener('click', () => {
    snapGrid = !snapGrid;
    saveSnapGrid(snapGrid);
    showSnap();
    placer.replan();
    toast(snapGrid ? 'Snap to grid.' : 'Free placing.');
  });
  h.ui.append(snapBtn);
  // D21 E3: 'Another one' (a docked bar with one button; the place bar's look).
  const anotherBar = el('div', 'float-bar docked another-bar');
  anotherBar.hidden = true;
  const anotherBtn = el('button', 'ok another-one');
  anotherBtn.type = 'button';
  const anotherWord = el('span', 'fb-word', 'Another one');
  anotherBtn.append(el('span', 'fb-glyph', '+'), anotherWord);
  anotherBar.append(anotherBtn);
  h.ui.append(anotherBar);
  /** The piece just placed from the bag, while its 'Another one' may show. */
  let another: { uid: number; until: number } | null = null;
  anotherBtn.addEventListener('click', () => {
    const it = another ? view.item(another.uid) : undefined;
    another = null;
    anotherBar.hidden = true;
    if (it) startCopyOf(it);
  });
  // E14: the slide is said once per page (the gold floor line and the green ghost say it after that).
  let slideSaid = false;
  const grid = new Grid3d(h.scene);
  const mark = new SelectMark3d(h.scene);
  const glow = new SeatGlow3d(h.scene);
  const plates = new TablePreview3d(h.scene);
  const guides = new AlignGuides3d(h.scene);
  const aisle = new AisleTint3d(h.scene); // D-TR14: faint red cells where guest routes pinch (advice only)
  let aisleSaid: string | null = null;
  // MED-1: a refused floor ghost on the door mat lights the mat (doorMat3d.ts); the line over the place bar says why (whyNot.ts).
  // 24 DEC: no tag over the ghost any more, it slid behind the Pieces button on a phone.
  const doorMat = new DoorMat3d(h.scene);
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
    wallCovered: (uid) => view.wallCovered(uid),
    select: (uid) => {
      if (!view.item(uid)) return;
      placer.cancel();
      selectItem(uid);
      focus = { uid, until: performance.now() + 1600 };
    },
  });

  const prepLabel = document.createElement('span');
  prepLabel.className = 'prep-preview';
  prepLabel.hidden = true;
  prepLabel.setAttribute('role', 'status');
  const placer = new Placer3d(h.scene, {
    room: () => view.room,
    items: () => all,
    gridSnap: () => snapGrid,
    commit: async (s, snap) => {
      if (s.uid === null) return false;
      const at = { center: s.center, facing: s.facing, snap, ...(s.rot ? { rot: s.rot } : {}), ...(s.side ? { side: s.side, mid: s.mid ?? 0 } : {}) };
      const ok = apply(s.origin ? await api.moveItem(s.uid, at) : await api.placeItem(s.uid, at));
      if (ok && !s.origin) {
        const c = view.centreOf(s.uid);
        if (c) h.placed?.({ x: c.x / U, z: c.y / U });
        // E3: a bag piece went down: 'Another one' offers the next copy beside it.
        another = { uid: s.uid, until: performance.now() + ANOTHER_ONE_MS };
      }
      return ok;
    },
    changed: () => {
      view.setHidden(placer.hiddenUids());
      syncAids();
      // K1 seat comfort: while a decor ghost is placed in the tavern, the seats it would make comfier glow.
      glow.set(glowSeats(view.room, all, placer.ghostItem(), placer.moving ? placer.uid : null));
      if (placer.slid && !slideSaid) {
        slideSaid = true;
        toast('Moved to the nearest free spot.');
      }
    },
  });

  const syncAids = (): void => {
    // H3: the faint lines where the ghost lines up with a neighbour or the room's centre.
    const plan = placer.planned;
    guides.set(placer.active && plan && placer.typeId ? alignGuides(view.room, all, { typeId: placer.typeId, uid: placer.uid, plan }) : []);
    grid.visible = build.on || placer.active;
    const onMat = placer.active && !!placer.typeId && ghostOnDoorMat(view.room, getFurnitureType(placer.typeId), plan);
    doorMat.set(onMat ? view.room : null);
    // D-TR14 aisle check: faint red cells + ONE toast line when the problem is new; never refuses a placement.
    const ghost = placer.ghostItem();
    const moving = placer.moving ? placer.uid : null;
    const ap = build.on || placer.active ? aislePlan(view.room, all, ghost, moving) : { cells: [], line: null };
    plates.set(view.room, all, ghost, moving);
    const prep = ghost && getFurnitureType(ghost.typeId).preps ? prepPreview(view.room, all, ghost, moving, h.skills()) : null;
    // T15D-12 (tester 15 Dec D: Place stayed grey with no line saying why): a red ghost says what to do over the bar.
    const preview = prep ?? (placer.active && placer.typeId && plan && !plan.ok ? whyNot(view.room, all, getFurnitureType(placer.typeId), plan, moving) : null);
    if (prepLabel.textContent !== (preview ?? '')) prepLabel.textContent = preview ?? '';
    prepLabel.hidden = !preview;
    aisle.set(ap.cells);
    if (ap.line && ap.line !== aisleSaid) toast(ap.line);
    aisleSaid = ap.line;
    h.setPlacing(placer.active);
  };

  const build = createBuildMode(h.ui, {
    onChange: (on) => {
      // TESTER 20 DEC B #4: a public room (the Grand Hotel lobby, a landing: negative ids) has no build mode, not even by the B key.
      if (on && publicHere) return void build.set(false);
      h.ui.classList.toggle('building', on); // the guests' chips and bubbles wait (build3d.css)
      if (!on) {
        autoBuild = false;
        placer.cancel();
        menu.close();
        focus = null;
        h.ended();
      }
      pieces.setBuild(on);
      snapBtn.hidden = !on;
      syncAids();
      if (on && !howSaid && sayHowToChange(view.room, all, placer.active)) {
        howSaid = true;
        toast(HOW_TO_CHANGE);
      }
    },
    escapeTaken: () => publicHere || !!h.away?.() || h.panelOpen() || h.ui.classList.contains('ch3d-on')
      || placer.active || menu.uid !== null || pieces.open,
  });

  const placeBar = createPlaceBar(h.ui, {
    onPlace: () =>
      void placer.place().then((ok) => {
        if (!ok && placer.active && !placer.valid) toast('It does not fit there.');
        // COLD READER round 3: placing that OPENED build mode (a first buy, a bag or hotbar piece) ends it when the piece is down, so the
        // next tap walks again (a new player was left in build mode after the wall step and could not walk out to the square).
        if (ok && autoBuild && !placer.active) build.set(false);
      }),
    onRotate: () => placer.rotate(),
    onCancel: () => {
      placer.cancel();
      if (autoBuild) build.set(false);
    },
    docked: true, // RUN 3D-1 #12: at the bottom edge with words, not over the room
  });
  placeBar.rotateButton.parentElement!.append(prepLabel);
  const menu = createItemMenu(h.ui, {
    onRotate: (uid) => rotatePlaced(uid),
    onPickUp: (uid) => {
      menu.close();
      void api.pickUpItem(uid).then((next) => (apply(next) ? toast('Back in your bag.') : toast('That cannot be picked up now.')));
    },
    onDuplicate: (uid) => {
      const it = view.item(uid);
      if (!it) return;
      if (nextInventoryUid(all, it.typeId) === null) return void toast(`No spare ${getFurnitureType(it.typeId).name}.`);
      startCopyOf(it); // closes the menu; D21: the ghost of the copy starts right beside it, same facing (move it where you like)
    },
    onAlign: (uid) => {
      const it = view.item(uid);
      if (!it) return;
      const move = wallCentreMove(view.room, it);
      if (!move) return void toast('Already in the middle of the wall.');
      void api.moveItem(uid, move).then((next) => apply(next) || toast('Something is in the way in the middle.'));
    },
    docked: true,
  });
  /** Turns a placed piece: furniture to its next facing, small decor one 15 degree step (a quarter with Snap to grid). */
  function rotatePlaced(uid: number): void {
    void api.rotateItem(uid, snapGrid).then((next) => apply(next) || toast('It cannot turn there.'));
  }
  // FP1 two-step Rotate: a tap is one step, holding the button spins small decor (the ghost, or the selected piece).
  holdSpin(placeBar.rotateButton, () => placer.free && placer.side === null && !snapGrid, () => placer.rotate());
  holdSpin(
    menu.rotateButton,
    () => {
      const it = menu.uid === null ? undefined : view.item(menu.uid);
      const t = it ? getFurnitureType(it.typeId) : null;
      return !!t && t.placeFree === true && !t.wall && !snapGrid;
    },
    () => menu.uid !== null && rotatePlaced(menu.uid),
  );

  /** The helper buttons of the item menu for this piece (Copy: greyed when the bag has none of the type; Centre: wall items). */
  function showActions(uid: number): void {
    const it = view.item(uid);
    if (!it) return;
    const hint = view.wallCovered(uid) ? 'Hidden. Tap a clear wall or pick up.' : null;
    menu.open(it.uid, getFurnitureType(it.typeId), canPickUp(it, all), hint);
    menu.setActions({ duplicate: nextInventoryUid(all, it.typeId) === null ? 'dim' : 'on', align: getFurnitureType(it.typeId).wall === true && !it.wallSide });
  }

  /** Selects a placed piece: the item menu opens for it (and the seat line of a tavern seat). */
  function selectItem(uid: number): void {
    const item = view.item(uid);
    if (!item) return;
    showActions(uid);
    const seatLine = seatLineFor(view.room, all, item.uid); // K1: "Cosy: 9. Lovely at 16"
    if (seatLine) toast(seatLine);
  }

  /** Where the pointer aims a ghost of this type: the back wall (wall items), a surface top (items that sit on one), else the ground. */
  const aim = (s: Screen, typeId: string, except: ReadonlySet<number>): Aim | null => {
    const ray = h.rayAt(s);
    const type = getFurnitureType(typeId);
    if (type.wall) {
      // FP1: any wall face that shows (back, left, right, front).
      const w = view.wallHit(ray);
      if (!w) return null;
      if (w.side === 'back') return { p: wallCentreFromHit({ x: w.run.from, y: w.run.line - WALL_BAND, w: w.run.to - w.run.from, h: WALL_BAND }, w.along / U, w.h) };
      return { p: sidePoint(w.side, w.run.line, w.along), wall: { side: w.side, mid: w.h * U } };
    }
    if (type.placeFree) {
      // FP1 small decor: the top of whatever is under the pointer (the piece rises onto it), else the floor.
      const top = view.topPoint(ray, except);
      if (top) return { p: top };
    } else if (type.onSurface || type.freeOnSurface) {
      const top = view.surfacePoint(ray, except);
      if (top) return { p: top };
    }
    const g = view.groundPoint(ray);
    return g ? { p: g } : null;
  };

  /** D21 E3: the next bag copy of a placed piece, right beside it with its facing (shared nextCopySpot); no spot near = the usual start. */
  function startCopyOf(it: FurnitureItem): boolean {
    if (nextInventoryUid(all, it.typeId) === null) {
      toast(`No ${getFurnitureType(it.typeId).name} left in the bag.`);
      return false;
    }
    const spot = it.roomId === view.room.id ? nextCopySpot(view.room, all, it, snapGrid ? 'grid' : true) : null;
    return startPlacing(it.typeId, spot ?? undefined);
  }

  /** Starts placing a bag item of this type (from the hotbar, the bag or a first purchase). D21: `ready` = a ghost already planned (Another one). */
  const startPlacing = (typeId: string, ready?: PlacingSession): boolean => {
    const type = getFurnitureType(typeId);
    if (h.away?.() || publicHere) {
      toast(`${type.name} goes in your tavern or room.`);
      return false;
    }
    if (!fitsRoomKind(type, view.room)) {
      toast(`${type.name} cannot go in this room.`);
      return false;
    }
    menu.close();
    another = null;
    if (ready) {
      if (!placer.startAt(ready)) {
        toast(`No ${type.name} left in the bag.`);
        return false;
      }
      if (type.wall && !ready.side && !view.backWallsShow) h.showBackWalls();
      const wasBuilding = build.on;
      build.set(true);
      autoBuild = !wasBuilding;
      ghostFocus = performance.now() + GHOST_FOCUS_MS;
      return true;
    }
    let at = h.viewCentre();
    // FIRST MINUTES 1 JAN: a new chair starts by a table where a guest can sit, not in the kitchen you happen to look at.
    const seat = seatStartSpot(view.room, all, typeId, at);
    if (seat) return startPlacing(typeId, seat);
    if (type.wall) {
      if (!view.backWallsShow) h.showBackWalls();
      // T13B-1: start where the piece FITS and, when a wall shows, on screen (the old clamp could start it red on a door wall, off screen).
      const area = edgeArea(innerWidth, innerHeight);
      const seen = (p: Point): boolean => {
        const band = bandOf(view.room, p);
        if (!band) return false;
        const floor = (band.y + band.h) / U;
        const s = h.toScreen(new THREE.Vector3(p.x / U, floor - p.y / U, floor));
        return s.x >= area.x + GHOST_FOCUS_EDGE_PX && s.x <= area.x + area.w - GHOST_FOCUS_EDGE_PX && s.y >= area.y + GHOST_FOCUS_EDGE_PX && s.y <= area.y + area.h - GHOST_FOCUS_EDGE_PX;
      };
      const spot = wallStartSpot(view.room, all, typeId, at, seen);
      const band = bandOf(view.room, at);
      if (spot) at = spot;
      else if (band) at = { x: Math.min(band.x + band.w - type.w / 2, Math.max(band.x + type.w / 2, at.x)), y: band.y + band.h / 2 };
    }
    if (!placer.startNew(typeId, at)) {
      toast(`No ${type.name} left in the bag.`);
      return false;
    }
    const wasBuilding = build.on;
    build.set(true);
    autoBuild = !wasBuilding;
    // TESTER 7 DEC MED-1: a new ghost that starts outside the free view (a wall piece on a back wall above the HUD) is eased into view.
    ghostFocus = performance.now() + GHOST_FOCUS_MS;
    return true;
  };
  let ghostFocus = 0;
  /** Cold reader round 3: build mode was switched on by startPlacing (not by the player): it ends with that placing. */
  let autoBuild = false;

  /** A press: the drag that is going on (null = the press is not ours). */
  let drag: { from: Screen; at: Screen; t: number; on: 'ghost' | 'selected' | 'piece'; held: boolean; view: boolean; uid: number | null; moved: boolean; aimAt: (s: Screen) => Screen; typeId: string } | null = null;
  const startDrag = (s: Screen, on: 'ghost' | 'selected' | 'piece'): Pick<NonNullable<typeof drag>, 'from' | 'at' | 't' | 'on' | 'held' | 'view' | 'moved'> => ({ from: s, at: s, t: performance.now(), on, held: false, view: false, moved: false });

  const startMoveAim = (s: Screen) => {
    const anchor = placer.dragAnchor;
    return grabAim(s, anchor ? h.toScreen(anchor) : s);
  };

  const ghostHit = (s: Screen): boolean => {
    const o = placer.object;
    const r = o ? screenRectOf(o, h.toScreen) : null;
    return !!r && s.x >= r.x - GRAB_MARGIN_PX && s.x <= r.x + r.w + GRAB_MARGIN_PX && s.y >= r.y - GRAB_MARGIN_PX && s.y <= r.y + r.h + GRAB_MARGIN_PX;
  };

  /** The finger is on the piece itself (or its plate), not just in the box round it. */
  const onGhost = (s: Screen): boolean => placer.object !== null && h.rayAt(s).intersectObject(placer.object, true).length > 0;

  /** The ghost goes to where the finger tapped. */
  const tapTo = (s: Screen): void => {
    const a = aim(s, placer.typeId!, placer.hiddenUids());
    if (a) placer.moveTo(a.p, a.wall);
    else if (getFurnitureType(placer.typeId!).wall) toast('That goes on a wall: tap a wall you can see.');
  };

  const followTo = (s: Screen): boolean => {
    if (!drag) return false;
    const a = aim(drag.aimAt(s), drag.typeId, placer.hiddenUids());
    if (!a) return false;
    placer.moveTo(a.p, a.wall);
    return true;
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
      if (placer.active) plates.set(view.room, all, placer.ghostItem(), placer.moving ? placer.uid : null);
      pieces.refresh();
    },
    /**
     * BAG ITEM WILL NOT PLACE (owner 5 Dec): true when the bag holds a piece this list does not know as a bag piece (a claw prize, a
     * craft, a gift came in after the last setItems), so "Place" would say "No ... left in the bag". The caller reads the items again.
     */
    bagStale(bag: readonly FurnitureItem[]): boolean {
      return bagItemsStale(all, bag);
    },
    /** A new room: nothing is being placed or selected any more. */
    setRoom(room: Room) {
      another = null;
      placer.cancel();
      menu.close();
      pieces.close();
      focus = null;
      grid.setRoom(room);
      // Another room (the door, the Rooms list, a card): building ends, so the first tap there walks again. The same room redrawn keeps it.
      if (endsWithRoom(builtIn, room.id)) build.set(false);
      builtIn = room.id;
      // TESTER 20 DEC B #4: the public pieces are not the player's: no Build button there (inline display, so the square's own
      // button.hidden switch in main.ts stays independent).
      publicHere = isPublicRoomId(room.id);
      if (publicHere) build.set(false);
      build.button.style.display = publicHere ? 'none' : '';
    },
    /** True while taps and presses belong to building (no walking). */
    get busy(): boolean {
      return build.on || placer.active;
    },
    /** The piece the finger moves now: where its drag began and where the finger is; null = none (also while the finger drags the view). */
    get dragging(): { from: Screen; at: Screen } | null {
      return drag?.moved ? drag : null;
    },
    /** The piece in the hand hangs on a wall. */
    get wallPiece(): boolean {
      return placer.typeId !== null && getFurnitureType(placer.typeId).wall === true;
    },
    /** Where the ghost's grip is on screen, null = no ghost. */
    ghostAt(): { x: number; y: number } | null {
      const a = placer.dragAnchor;
      return a ? h.toScreen(a) : null;
    },
    /** The view moved under a finger that stands still: the piece stays with the finger. */
    follow(): void {
      if (drag?.moved) followTo(drag.at);
    },
    /** The player moves the view: an ease to a new ghost or a listed piece stops. */
    lookedAround(): void {
      ghostFocus = 0;
      focus = null;
    },
    /** The bag may take over idle tavern building after picking up a piece. */
    get idleInTavern(): boolean {
      return view.room.kind === 'shop' && build.on && !drag && !placer.active && menu.uid === null && !pieces.open;
    },
    /** A press went down; true = it is ours (a ghost or item drag). */
    press(s: Screen): boolean {
      if (placer.active && ghostHit(s)) {
        drag = { ...startDrag(s, 'ghost'), uid: null, aimAt: startMoveAim(s), typeId: placer.typeId! };
        return true;
      }
      if (build.on && !placer.active) {
        const item = view.pick(h.rayAt(s));
        if (item) {
          drag = { ...startDrag(s, item.uid === menu.uid ? 'selected' : 'piece'), uid: item.uid, aimAt: (at) => at, typeId: item.typeId };
          return true;
        }
      }
      return false;
    },
    move(s: Screen) {
      if (!drag) return;
      const was = drag.at;
      drag.at = s;
      if (drag.view) return h.look(s.x - was.x, s.y - was.y);
      if (!drag.moved && Math.hypot(s.x - drag.from.x, s.y - drag.from.y) < MOVE_PX) return;
      if (!drag.moved && dragMoves({ on: drag.on, mouse: h.mouse(), restedMs: drag.held ? HOLD_GRAB_MS : performance.now() - drag.t }) === 'view') {
        drag.view = true;
        focus = null;
        ghostFocus = 0;
        return h.look(s.x - drag.from.x, s.y - drag.from.y);
      }
      if (!drag.moved && drag.uid !== null) {
        // Build mode: the item starts moving with the finger.
        menu.close();
        if (!placer.startMove(drag.uid)) return void (drag = null);
        drag.aimAt = startMoveAim(drag.from);
      }
      drag.moved = true;
      followTo(s);
    },
    release(s: Screen, tap: boolean, cancelled = false) {
      const d = drag;
      if (!d) return;
      // Leaving a wall keeps the last preview in place. Only drop it on a fresh wall hit.
      const missedWall = !cancelled && d.uid !== null && d.moved && getFurnitureType(d.typeId).wall && !followTo(s);
      drag = null;
      if (d.view) return h.lookEnd();
      // 24 DEC: the grab box is wider than the piece; a tap on the floor inside it moves the ghost like any other floor tap.
      if (d.on === 'ghost' && !d.moved && tap && !cancelled && placer.active && !onGhost(s)) return tapTo(s);
      if (d.uid !== null && !d.moved) {
        // A tap on an item selects it (a slower press too; a held one did already).
        if (!cancelled && !d.held) selectItem(d.uid);
        return;
      }
      if (d.uid !== null && d.moved) void dropPiece(placer, d.uid, cancelled, toast, missedWall);
    },
    /** A tap that nothing claimed; true = building used it (never walks while building). */
    tap(s: Screen): boolean {
      if (placer.active) {
        tapTo(s);
        return true;
      }
      if (!build.on) return false;
      const sel = menu.uid;
      if (sel === null && h.pickBlock?.(s)) return true;
      if (sel !== null) {
        const item = view.item(sel);
        const p = item ? aim(s, item.typeId, new Set([sel])) : null;
        // A wall piece and a tap off the walls: say so, the piece stays selected.
        if (item && !p && getFurnitureType(item.typeId).wall) {
          toast('That goes on a wall: tap a wall you can see.');
          return true;
        }
        menu.close();
        // A tap on a free spot moves the selected item there (it lands only when it fits).
        if (item && p) {
          placer.startMove(sel);
          placer.moveTo(p.p, p.wall);
          void placer.place().then((ok) => {
            if (ok) return;
            placer.cancel();
            toast('It does not fit there.');
            // Nothing moved: the piece stays in your hand (tap another spot, or turn it).
            if (build.on && menu.uid === null) showActions(sel);
          });
        }
      }
      return true;
    },
    /** Every frame: the bars follow the ghost or the selected item. */
    update() {
      const ghost = placer.object;
      glow.update(performance.now() / 1000);
      // Held still on a placed piece: it is picked (a tick), so the drag that follows moves it.
      if (drag && drag.uid !== null && !drag.held && !drag.moved && !drag.view && performance.now() - drag.t >= HOLD_GRAB_MS) {
        drag.held = true;
        haptic('tap');
        if (menu.uid !== drag.uid) selectItem(drag.uid);
      }
      // MED-1: a new ghost outside the free view (a wall piece on a back wall under the HUD) eases into it; a drag or a place stops it.
      if (ghostFocus) {
        if (!placer.active || drag || performance.now() > ghostFocus) ghostFocus = 0;
        else if (ghost) {
          const r = screenRectOf(ghost, h.toScreen);
          // The edge area keeps the right column (Worlds / Build discs) clear on a phone too.
          const shift = r ? ghostIntoView(r, edgeArea(innerWidth, innerHeight), GHOST_FOCUS_EDGE_PX) : null;
          if (shift) h.pan(shift.dx * 0.25, shift.dy * 0.25);
          else ghostFocus = 0;
        }
      }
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
      const ghostRect = ghost ? screenRectOf(ghost, h.toScreen) : null;
      placeBar.update(ghostRect, placer.valid);
      // D21 E3: 'Another one' while the piece just placed is there, the bag still has one and nothing else is going on.
      const anotherItem = another && !placer.active && menu.uid === null && !h.away?.() && performance.now() < another.until ? view.item(another.uid) : undefined;
      const left = anotherItem ? countInInventory(all, anotherItem.typeId) : 0;
      if (another && (!anotherItem || left === 0)) another = null;
      setHidden(anotherBar, !anotherItem || left === 0);
      if (!anotherBar.hidden) {
        const word = `Another one (${left})`;
        if (anotherWord.textContent !== word) {
          anotherWord.textContent = word;
          anotherBtn.title = `Place another ${getFurnitureType(anotherItem!.typeId).name} right beside it (${left} in the bag)`;
          anotherBtn.setAttribute('aria-label', anotherBtn.title);
        }
      }
      const sel = menu.uid === null ? undefined : view.model(menu.uid);
      menu.follow(sel ? screenRectOf(sel, h.toScreen) : null);
      // The selected item shows a calm ring (none while it is being moved: then the ghost shows).
      const selItem = menu.uid === null ? undefined : view.item(menu.uid);
      mark.update(build.on && !placer.active && sel ? sel : null, selItem ? getFurnitureType(selItem.typeId).wall === true && !selItem.wallSide : false, performance.now() / 1000);
    },
  };
}

export type Build3d = ReturnType<typeof setupBuild3d>;
