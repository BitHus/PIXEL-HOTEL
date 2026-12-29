// THE FISHMONGER IN THE PARK (owner 29 Dec 2026): the blue striped fish stall of the beach sheet (beachHouses3d.ts fishStall, one drawing, no sign)
// beside the road from town to the pond, with the seller beside it. A tap on the stall or the seller walks you to the counter and opens it
// (fishmongerPanel3d.ts). Wraps the lakeside place like the pier board does: with a line out every tap stays the fishing's own.
import * as THREE from 'three';
import { WOODS, type GameAPI, type Point, type Room } from '@pixel-hotel/shared';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { fishStall } from '../beach/beachHouses3d.ts';
import { Character } from '../character.ts';
import { personCue } from '../core/cueShapes.ts';
import { YAW } from '../core/facing.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import { U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { roleLook } from '../people/roles3d.ts';
import { bake, bakedSolid, freeTemplate } from '../square/squareBake.ts';
import { woodsDress } from '../woods/woodsSeason.ts';
import { setupFishmongerPanel } from './fishmongerPanel3d.ts';
import { createWalkUp } from './walkUp.ts';

export interface FishmongerHooks {
  api: GameAPI;
  ui: HTMLElement;
  me: OwnAvatar3d;
  panels: Panels;
  toast: Toast;
  scene: THREE.Object3D;
  changed(): void;
}

/** The stall's middle, the counter's front and the seller's own cell beside it: behind the ice the awning hides a doll from the camera. */
const AT = WOODS.fishmonger;
export const FISH_COUNTER: Point = { x: AT.x * U, y: (AT.y + 1.5) * U };
const SELLER = { x: AT.x + 1.95, z: AT.y + 0.6 };
/** What a tap may hit. */
const BODY = { x: AT.x + 0.4, z: AT.y, hw: 1.9, hd: 1, h: 2.3 };

export function addFishmonger(lake: Lake3d, h: FishmongerHooks): { open(): void } {
  const base = { tap: lake.tap, cues: lake.cues, update: lake.update, enter: lake.enter, leave: lake.leave, walkedAway: lake.walkedAway };
  let stall: THREE.Group | null = null;
  let seller: Character | null = null;
  const walkUp = createWalkUp({ walk: (to) => h.api.walk(to), follow: (path, arrive) => h.me.follow(path, arrive, true) });
  const panel = setupFishmongerPanel({
    api: h.api, ui: h.ui, panels: h.panels, toast: h.toast, changed: h.changed,
    sold: (gems) => seller?.gesture(gems >= 100 ? 'cheer' : 'talk', 900),
  });
  const box = new THREE.Box3(new THREE.Vector3(BODY.x - BODY.hw, 0, BODY.z - BODY.hd), new THREE.Vector3(BODY.x + BODY.hw, BODY.h, BODY.z + BODY.hd));
  const hit = new THREE.Vector3();

  const show = (): void => {
    if (stall) return;
    const root = new THREE.Group();
    fishStall(root, 0, 0, woodsDress().snow);
    const b = bake(root);
    freeTemplate(root);
    stall = new THREE.Group();
    stall.name = 'fishmonger';
    stall.position.set(AT.x, 0, AT.y);
    if (b.solid) {
      const m = new THREE.Mesh(b.solid, bakedSolid);
      m.castShadow = m.receiveShadow = true;
      stall.add(m);
    }
    b.glow?.dispose();
    seller = new Character(roleLook('fishmonger'), { x: SELLER.x * U, y: SELLER.z * U }, 0);
    seller.face(YAW.down);
    h.scene.add(stall, seller.root);
  };
  const hide = (): void => {
    walkUp.cancel();
    stall?.removeFromParent();
    stall?.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    seller?.root.removeFromParent();
    seller?.dispose();
    stall = seller = null;
  };

  const trade = (): void => {
    h.me.c.face(YAW.up);
    seller?.face(Math.atan2(FISH_COUNTER.x / U - SELLER.x, FISH_COUNTER.y / U - SELLER.z));
    seller?.gesture('wave', 800);
    panel.open();
  };
  const goThere = (): void => void walkUp.go(FISH_COUNTER, trade, () => h.toast('There is no way there.'));

  lake.tap = (ray, ground) => {
    if (!stall || lake.fishing || !ray.ray.intersectBox(box, hit)) {
      walkUp.cancel();
      return base.tap(ray, ground);
    }
    // The pond's own things in front of the stall win when they are nearer.
    goThere();
    return true;
  };
  lake.walkedAway = () => {
    walkUp.cancel();
    base.walkedAway();
  };
  lake.cues = () => {
    const out = base.cues?.() ?? [];
    if (stall) out.push(personCue('fishmonger', FISH_COUNTER, 'shop', { over: { x: SELLER.x, z: SELLER.z }, body: BODY }));
    return out;
  };
  lake.update = (dt, t, yaw) => {
    base.update(dt, t, yaw);
    if (!seller) return;
    const p = h.me.pos;
    seller.root.visible = Math.hypot(p.x / U - AT.x, p.y / U - AT.y) < 17;
    if (seller.root.visible) seller.update(dt, t);
  };
  lake.enter = async (room: Room) => {
    show();
    await base.enter?.(room);
  };
  lake.leave = () => {
    hide();
    base.leave?.();
  };
  return { open: goThere };
}
