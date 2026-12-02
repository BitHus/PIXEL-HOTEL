// CS1 THE CASTLE SQUARE in 3D (docs/PLAN-CASTLE-SQUARE.md 3): a public data room like the Grand Hotel lobby (negative id, never saved).
// This module is the square's Place3d: a tap on a stall (its counter, awning, sign or seller) walks to the front of its counter, the seller
// waves and the STALL PANEL opens (open stalls); a covered stall says it is setting up; stepping onto the south arch opens the Travel map.
// The read-only guard (hotel/publicGuard.ts) shadows the api while you are here: walks and sits plan on the square's grid, nothing can be
// placed or broken; buying is the catalog's own buy flow. The room switch (fade, view, camera) is places3d.ts. No rules here.
import type * as THREE from 'three';
import {
  getStall, onSquareArch, squareArrival, squareLookup, squareScene, squareViewItems, stallFront, type FurnitureItem, type GameAPI, type Point,
  type Room, type SquareScene, type StallId,
} from '@pixel-hotel/shared';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Place3d } from '../game/places3d.ts';
import { createPublicGuard } from '../hotel/publicGuard.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { YAW } from '../core/facing.ts';
import { createStallPanel, type StallBuys } from './stallPanel3d.ts';
import { buildStalls, type Stalls3d } from './stalls3d.ts';

export interface Square3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  view: RoomView3d;
  me: OwnAvatar3d;
  /** The seats place (the benches: sit through the api, the guard plans it on the square's grid). */
  seats: Place3d;
  /** Shows a data room: fade, the view with these pieces, the avatar at `at`, the camera (places3d.ts). False = busy, nothing changed. */
  show(room: Room, items: FurnitureItem[], at: Point): Promise<boolean>;
  /** The Travel map. */
  showTravel(): void;
  /** The catalog's buy flows (confirm first, then one GameAPI call). */
  buys: StallBuys;
  gems(): number;
  /** The square hides the hotbar and the Build button (nothing to place or punch here). */
  hudForSquare(on: boolean): void;
}

export function setupSquare3d(h: Square3dHooks) {
  const { api, toast, view, me } = h;
  const guard = createPublicGuard(api);
  let scene: SquareScene | null = null;
  let stalls: Stalls3d | null = null;
  /** The arch: armed once the avatar stood off it (arriving next to it never sends you away). */
  let archArmed = false;
  const panel = createStallPanel({
    ui: h.ui,
    panels: h.panels,
    buys: h.buys,
    gems: h.gems,
    stall: async (id) => (await api.getSquare()).stalls.find((s) => s.id === id) ?? null,
  });

  function walkThen(to: Point, then: (() => void) | null): void {
    void api.walk(to).then((path) => {
      if (!path) return toast('There is no way there.');
      if (path.length <= 1) return then?.();
      me.follow(path, then, true);
    });
  }

  /** Talk to a stall: walk to the front of its counter, the seller waves, then its panel (or the setting-up line). */
  async function talk(id: StallId): Promise<void> {
    const s = getStall(id);
    const front = stallFront(id);
    if (!s || !front) return;
    const v = (await api.getSquare()).stalls.find((x) => x.id === id);
    walkThen(front, () => {
      me.c.face(YAW.up);
      stalls?.greet(id);
      if (!v?.open) return toast(`${s.sign}: ${s.seller.name} is still setting up. Opens soon.`);
      void panel.open(id);
    });
  }

  const place: Place3d = {
    claims: (ray) => !!scene && (stalls?.pick(ray) ?? null) !== null,
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (!scene) return false;
      const hit = stalls?.pick(ray) ?? null;
      if (hit) {
        void talk(hit);
        return true;
      }
      if (h.seats.tap(ray, ground)) return true;
      if (!ground) return true;
      if (onSquareArch(ground) && onSquareArch(me.pos) && !me.c.walking) {
        h.showTravel();
        return true;
      }
      walkThen(ground, null);
      return true;
    },
    update(dt, t) {
      if (!scene) return;
      stalls?.update(dt, t);
      const on = onSquareArch(me.pos);
      if (on && archArmed) {
        archArmed = false;
        h.showTravel();
      } else if (!on) archArmed = true;
    },
    leave() {
      stalls?.dispose();
      stalls = null;
      scene = null;
      h.hudForSquare(false);
      if (h.panels.open === 'stall') h.panels.close();
    },
  };

  async function enter(): Promise<void> {
    const next = squareScene();
    const at = squareArrival();
    const viewItems = squareViewItems(next);
    guard.enter(next, () => me.pos, { lookup: squareLookup, viewItems });
    if (!(await h.show(next.room, viewItems, at))) {
      if (!scene) guard.exit();
      return;
    }
    scene = next;
    archArmed = false;
    const v = await api.getSquare();
    stalls = buildStalls(view.group.parent ?? view.group, v);
    me.c.face(YAW.up);
    h.hudForSquare(true);
  }

  return {
    place,
    get inSquare(): boolean {
      return scene !== null;
    },
    enter,
    /** Walk to a stall and talk (the same as a tap on it). */
    talk,
    /** Out of the square (another room opens): props gone, the api is the real one again. */
    exit(): void {
      place.leave?.();
      guard.exit();
    },
    status: (): string => (scene ? 'You are at the market' : 'Market stalls: seeds and furniture'),
  };
}

export type Square3d = ReturnType<typeof setupSquare3d>;
