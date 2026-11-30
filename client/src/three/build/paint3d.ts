// PAINT CELLS in 3D (BG1, the 3D port of build/floorPaint.ts + game/placing.ts paint): Room > Paint cells (or Paint soil on the farm)
// opens the 2D paint bar (ui/paintBar: brushes, grid #, Done); while it is on, a press belongs to the paint: a tap paints the one cell,
// a drag paints the rectangle from the first cell to the last (a calm preview shows it, red cells are off the floor). Two fingers
// still zoom. Every paint is one GameAPI paintFloor call; the room that comes back is redrawn by the caller. Escape or Done ends it.
import * as THREE from 'three';
import { cellOf, type GameAPI, type Point, type Room } from '@pixel-hotel/shared';
import { createPaintBar } from '../../ui/paintBar.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Screen } from '../core/input.ts';
import { Grid3d } from './grid3d.ts';
import { firstBrush, paintableStyles, previewCells, type Cell } from './paintCells.ts';

export interface Paint3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  scene: THREE.Scene;
  toast: Toast;
  rayAt(s: Screen): THREE.Raycaster;
  /** The ground plane point (world px) under the ray, also off the floor. */
  groundPoint(r: THREE.Raycaster): Point | null;
  room(): Room;
  /** The player's unlocked style keys ('floor:<id>'). */
  unlocked(): Promise<readonly string[]>;
  /** paintFloor answered with the new room: the caller redraws it (view, blocks, build). */
  roomChanged(room: Room): void;
  /** Painting started or ended (the caller hides the hotbar like while placing). */
  setActive(on: boolean): void;
}

export interface Paint3d {
  readonly active: boolean;
  /** Starts painting the room you are in (the first brush: soil on the farm, else an unlocked floor that is not the room's own). */
  start(): Promise<void>;
  end(): void;
  /** A press while painting: true = it is the paint's (main.ts gives it move and release). */
  press(at: Screen): boolean;
  move(at: Screen): void;
  release(at: Screen, tap: boolean): void;
  /** The room changed under the paint (a door, Worlds): the paint ends. */
  setRoom(room: Room): void;
}

const Y = 0.02;

export function setupPaint3d(h: Paint3dHooks): Paint3d {
  let brush: string | null = null;
  let unlocked: readonly string[] = [];
  let from: Cell | null = null;
  let busy = false;
  let gridOn = true;
  const grid = new Grid3d(h.scene);
  const preview = new THREE.Group();
  preview.renderOrder = 3;
  h.scene.add(preview);
  const cellGeo = new THREE.PlaneGeometry(0.92, 0.92);
  cellGeo.rotateX(-Math.PI / 2);
  const okMat = new THREE.MeshBasicMaterial({ color: 0x9ce58a, transparent: true, opacity: 0.45, depthWrite: false });
  const badMat = new THREE.MeshBasicMaterial({ color: 0xe4574c, transparent: true, opacity: 0.4, depthWrite: false });

  const bar = createPaintBar(h.ui, {
    onBrush: (id) => {
      if (brush === null) return;
      brush = id;
      sync();
    },
    onGrid: () => {
      gridOn = !gridOn;
      sync();
    },
    onDone: () => end(),
  });

  const sync = (): void => {
    bar.update(brush, paintableStyles(h.room(), unlocked), gridOn);
    grid.visible = brush !== null && gridOn;
    h.ui.classList.toggle('painting', brush !== null);
  };

  const clearPreview = (): void => {
    preview.clear();
  };
  const drawPreview = (a: Cell, b: Cell): void => {
    clearPreview();
    for (const x of previewCells(h.room(), a, b)) {
      const m = new THREE.Mesh(cellGeo, x.ok ? okMat : badMat);
      m.position.set(x.c + 0.5, Y, x.r + 0.5);
      m.renderOrder = 3;
      preview.add(m);
    }
  };

  const cellAt = (at: Screen): Cell | null => {
    const p = h.groundPoint(h.rayAt(at));
    return p ? cellOf(p) : null;
  };

  async function commit(a: Cell, b: Cell): Promise<void> {
    if (brush === null || busy) return;
    busy = true;
    try {
      const room = h.room();
      const next = await h.api.paintFloor(room.id, a, b, brush);
      if (!next) return h.toast('Nothing to paint there: pick cells on the floor.');
      h.roomChanged(next);
      grid.setRoom(next);
    } finally {
      busy = false;
    }
  }

  function end(): void {
    if (brush === null) return;
    brush = null;
    from = null;
    clearPreview();
    sync();
    h.setActive(false);
  }

  return {
    get active() {
      return brush !== null;
    },
    async start() {
      unlocked = await h.unlocked();
      const room = h.room();
      const first = firstBrush(room, unlocked);
      if (first === null) return h.toast('You have no floor to paint with yet. Buy floors in the Catalog (Decor).');
      brush = first;
      grid.setRoom(room);
      sync();
      h.setActive(true);
      h.toast(room.kind === 'farm' ? 'Tap a cell or drag a rectangle: soil grows seeds, grass takes soil away.' : 'Tap a cell or drag a rectangle to paint it.');
    },
    end,
    press(at) {
      if (brush === null) return false;
      from = cellAt(at);
      if (from) drawPreview(from, from);
      return true;
    },
    move(at) {
      const here = cellAt(at);
      if (from && here) drawPreview(from, here);
    },
    release(at, tap) {
      const here = cellAt(at) ?? from;
      const a = from;
      from = null;
      clearPreview();
      if (!a || !here) return;
      void commit(a, tap ? a : here);
    },
    setRoom(room) {
      if (brush !== null) end();
      grid.setRoom(room);
    },
  };
}

