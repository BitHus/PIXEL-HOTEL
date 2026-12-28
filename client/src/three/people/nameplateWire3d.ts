// ST3-3 NAMEPLATES wiring: makes the plates, reads the device pref, feeds them the people who have a name TODAY (the castle square's
// sellers, read from the shared stall data; the lobby's players plug in later with plates.addSource) and ticks them once a frame in a room.
// The own avatar has no plate. In a run or the realm nothing shows. No rules here.
import type * as THREE from 'three';
import { BUILD_CELL, isSquareRoomId, NAMEPLATE_MODES, STALL_W, STALLS, type GameAPI, type NameplateMode, type SquareView } from '@pixel-hotel/shared';
import { loadPrefs, savePrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { U } from '../kit.ts';
import { bubbleUp } from './bubbleUp.ts';
import { floatAbove, headTopAt } from './blocky/heights.ts';
import { BLOCKY } from './blocky/proportions.ts';
import { Nameplates3d, worldPerPx, type PlatePerson } from './nameplate3d.ts';

/** Where a stall's seller stands, in cells from the stall's top-left (the same spot as square/stalls3d.ts SELLER_Z). */
const SELLER_Z = 1.02;
const NAMES_LABEL: Record<NameplateMode, string> = { near: 'Near', all: 'All', off: 'Off' };

export interface NameplateWire {
  plates: Nameplates3d;
  /** Settings row text and the next-mode click ('Names: Near / All / Off'). */
  label(): string;
  cycle(): void;
  /** The per-frame job (call from the frame loop's ticks). */
  tick(now: number): void;
}

export function setupNameplates3d(h: {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  api: GameAPI;
  storage: SaveStorage;
  roomId(): number;
  /** The own avatar's ground point (world units). */
  own(): { x: number; z: number };
  /** A run or the realm owns the screen. */
  away(): boolean;
  viewH(): number;
}): NameplateWire {
  const plates = new Nameplates3d(h.scene);
  plates.mode = loadPrefs(h.storage).nameplates;
  // The square's sellers: the open stalls (the view is read now and then, never every frame).
  let view: SquareView | null = null;
  let asked = -1e9;
  const head = floatAbove(headTopAt(BLOCKY, BLOCKY.hipY));
  plates.addSource((now, out) => {
    if (!isSquareRoomId(h.roomId()) || bubbleUp()) return; // someone speaks: that is read first
    if (now - asked > 5000) {
      asked = now;
      void h.api.getSquare().then((v) => (view = v)).catch(() => {});
    }
    for (const s of STALLS) {
      // CS STALL EMBLEMS: the stall signs show a trade emblem, so the plate carries the stall's NAME too (near / on tap). A covered stall
      // has no seller yet: its plate is the stall name alone, over the counter.
      const open = !view || (view.stalls.find((v) => v.id === s.id)?.open ?? false);
      const p: PlatePerson = {
        id: `seller:${s.id}`,
        kind: 'npc',
        name: open ? `${s.seller.name}, ${s.sign}` : `${s.sign} (soon)`,
        dist: 0,
        head: { x: ((s.cell.c + STALL_W / 2) * BUILD_CELL) / U, y: open ? head : 1.4, z: ((s.cell.r + SELLER_Z) * BUILD_CELL) / U },
      };
      out.push(p);
    }
  });
  return {
    plates,
    label: () => `Names: ${NAMES_LABEL[plates.mode]}`,
    cycle() {
      plates.mode = NAMEPLATE_MODES[(NAMEPLATE_MODES.indexOf(plates.mode) + 1) % NAMEPLATE_MODES.length]!;
      savePrefs(h.storage, { ...loadPrefs(h.storage), nameplates: plates.mode });
    },
    tick(now) {
      if (h.away()) return plates.hide();
      plates.update(now, h.own(), worldPerPx(h.camera, h.viewH()));
    },
  };
}
