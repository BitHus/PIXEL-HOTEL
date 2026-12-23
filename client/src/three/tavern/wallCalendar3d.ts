// THE WALL CALENDAR's tap and page (Bouwlijst 55): the board itself is part of the room (room/shell/wallCalendar.ts); World.wallCalendar() is the box
// a finger can hit. The page is read once per opening (GameAPI.getTavernCalendar, read only).
import type * as THREE from 'three';
import { guestLook, notableOf, type GameAPI } from '@pixel-hotel/shared';
import { createWeekPanel } from '../../ui/weekPanel.ts';
import type { Panels } from '../../ui/panels.ts';
import { disposeThumbs, thumbOfLook } from '../charMaker/thumbs3d.ts';
import { guestLook3d } from '../people/guestDress3d.ts';
import type { World } from '../world.ts';

export function setupWallCalendar3d(h: { ui: HTMLElement; api: GameAPI; panels: Panels; world(): Pick<World, 'wallCalendar'>; winter(): boolean }) {
  const faceOf = (id: string): string | null => {
    const n = notableOf(id);
    if (!n) return null;
    try {
      return thumbOfLook(guestLook3d(guestLook(n.lookSeed), h.winter()), 'head');
    } catch {
      return null; // a phone without a spare WebGL context
    } finally {
      disposeThumbs();
    }
  };
  const panel = createWeekPanel(h.ui, faceOf);
  h.panels.add('week', panel.el);
  const open = async (): Promise<void> => {
    panel.update((await h.api.getTavernCalendar()).things);
    h.panels.show('week');
  };
  const under = (ray: THREE.Ray): boolean => {
    const box = h.world().wallCalendar?.() ?? null;
    return box !== null && ray.intersectsBox(box);
  };
  return {
    open,
    under,
    /** A tap on the calendar opens the page at once, from anywhere in the room. */
    tap(ray: THREE.Ray): boolean {
      if (!under(ray)) return false;
      void open();
      return true;
    },
  };
}
