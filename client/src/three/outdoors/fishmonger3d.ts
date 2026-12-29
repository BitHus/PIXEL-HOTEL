// THE FISHMONGER IN THE PARK (owner 29 Dec 2026): his stall (fishStall3d.ts) beside the road from
// town to the pond, with the seller behind the counter. A tap on the stall or the seller walks you to the counter and opens it
// (fishmongerPanel3d.ts). Wraps the lakeside place like the pier board does: with a line out every tap stays the fishing's own.
import * as THREE from 'three';
import { PARK_RESTS, WOODS, type GameAPI, type Point, type Room } from '@pixel-hotel/shared';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { Character } from '../character.ts';
import { personCue } from '../core/cueShapes.ts';
import type { Cue } from '../core/nearCue.ts';
import { sellerIcon } from '../core/shopPicture.ts';
import { YAW } from '../core/facing.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import { U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { roleLook } from '../people/roles3d.ts';
import { woodsDress } from '../woods/woodsSeason.ts';
import { loadFishStall, STALL_BODY, STALL_SELLER } from './fishStall3d.ts';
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

/** The stall's middle, the counter's front and the seller behind the ice. */
const AT = WOODS.fishmonger;
export const FISH_COUNTER: Point = { x: AT.x * U, y: (AT.y + 1.5) * U };
const SELLER = { x: AT.x + STALL_SELLER.x, z: AT.y + STALL_SELLER.z };
/** What a tap may hit. */
const BODY = { ...STALL_BODY, x: AT.x + STALL_BODY.x, z: AT.y + STALL_BODY.z };

/** The benches and logs of the park, as boxes to tap (they are no near cues). */
const RESTS: readonly Box[] = PARK_RESTS.map((r) => ({ x: r.x, z: r.z, hw: 0.8, hd: 0.8, h: 0.6 }));
type Box = NonNullable<Cue['body']>;

/** Does the finger meet something of the park before it meets the stall (`stallAt` = how far along the ray that is)? A tree or a bench in front of
 *  the stall is then what was meant, not the stall behind it. */
export function nearerThing(ray: THREE.Ray, stallAt: number, cues: readonly Cue[], more: readonly Box[] = RESTS): boolean {
  const at = new THREE.Vector3();
  const box = new THREE.Box3();
  return [...cues.map((c) => c.body ?? { x: c.x, z: c.z, hw: c.hw, hd: c.hd, h: c.top }), ...more].some((b) => {
    box.min.set(b.x - b.hw, 0, b.z - b.hd);
    box.max.set(b.x + b.hw, b.h, b.z + b.hd);
    return ray.intersectBox(box, at) !== null && at.distanceTo(ray.origin) < stallAt;
  });
}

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
    const here = new THREE.Group();
    here.name = 'fishmonger';
    here.position.set(AT.x, 0, AT.y);
    stall = here;
    void loadFishStall(woodsDress().snow).then((g) => here.add(g));
    seller = new Character(roleLook('fishmonger'), { x: SELLER.x * U, y: SELLER.z * U }, 0);
    seller.face(YAW.down);
    seller.groundY = STALL_SELLER.step; // chest and hands over the counter
    h.scene.add(stall, seller.root);
  };
  const hide = (): void => {
    walkUp.cancel();
    stall?.removeFromParent();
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
    if (nearerThing(ray.ray, hit.distanceTo(ray.ray.origin), base.cues?.() ?? [])) {
      walkUp.cancel();
      if (base.tap(ray, ground)) return true;
    }
    goThere();
    return true;
  };
  lake.walkedAway = () => {
    walkUp.cancel();
    base.walkedAway();
  };
  lake.cues = () => {
    const out = base.cues?.() ?? [];
    if (stall) out.push(personCue('fishmonger', FISH_COUNTER, 'shop', { over: { x: SELLER.x, z: SELLER.z }, body: BODY, ...sellerIcon('fishmonger') }));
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
