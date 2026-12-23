// D-TR4 + CL-1 WIPE-DOWN (3D). The rule is shared/src/tableTidy.ts; the marks are TavernView.crumbs. This file only shows: a few crumbs on the
// table at a seat a guest left (small flat specks, not pickable), a tap on them (the avatar walks over first when out of reach) and walking past with
// a loaded tray wipe them (GameAPI wipeCrumbs). QUIET JOBS 23 DEC: the guest's EMPTY MUG stands beside the crumbs (the old specks alone were hard
// to see on a phone); one tap takes the mug and wipes the table: a puff, a clink, the words only the first time.
// NEVER required: the seat works as always, skipped crumbs fade by themselves. Renown only.
import * as THREE from 'three';
import { crumbAt, crumbsInReach, wipeText, type Crumb, type GameAPI } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { hex, U } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { Particles3d } from '../core/particles3d.ts';
import { mug } from '../models/common.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Tidy3dHooks {
  api: GameAPI;
  store: TavernStore;
  scene: THREE.Scene;
  toast: Toast;
  me: OwnAvatar3d;
  particles?: Particles3d;
}

/** Speck offsets (world units), sizes and crust tone (0 = crust, 1 = crumb): a small scatter around the seat spot.
 *  LOOK 18 DEC (tester a-t1: 'grey sticks on the table'): the specks were paper-thin flat tiles that the lamp light turned grey; now they are
 *  small chunky bread bits in two warm tones, a little proud of the table top, so they read as crumbs. Same spots, same tap, same wipe. */
const SPECKS: [number, number, number, number][] = [
  [0, 0, 0.055, 0],
  [0.09, 0.05, 0.04, 1],
  [-0.08, 0.07, 0.045, 0],
  [0.04, -0.09, 0.035, 1],
  [-0.05, -0.05, 0.035, 0],
];
const noRaycast = (): void => {};

export function setupTidy3d(h: Tidy3dHooks) {
  const root = new THREE.Group();
  h.scene.add(root);
  const geo = new THREE.BoxGeometry(1, 0.6, 1);
  geo.translate(0, 0.3, 0);
  const tones = [new THREE.MeshLambertMaterial({ color: hex('oak') }), new THREE.MeshLambertMaterial({ color: hex('tan') })];
  const shown = new Map<string, THREE.Group>();
  /** Seat keys with a wipe on its way (no double calls while the API answers). */
  const busy = new Set<string>();

  const crumbs = (): Crumb[] => h.store.view.crumbs ?? [];
  /** Where a tap ray meets the table top (px). FOUND 23 DEC: the floor point lies behind the table, so a tap ON the crumbs missed them. */
  const top = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(SURFACE_Y.table ?? 0.82));
  const hit = new THREE.Vector3();
  const under = (ray: THREE.Ray): Crumb | null => (ray.intersectPlane(top, hit) ? crumbAt(asTidy(), { x: hit.x * U, y: hit.z * U }, h.store.view.at) : null);
  const asTidy = () => ({ crumbs: crumbs(), fresh: [] });

  const make = (c: Crumb): THREE.Group => {
    const g = new THREE.Group();
    for (const [dx, dz, s, tone] of SPECKS) {
      const m = new THREE.Mesh(geo, tones[tone]!);
      m.scale.set(s, s, s * 0.8);
      m.position.set(dx, 0, dz);
      m.rotation.y = dx * 9 + dz * 5;
      m.raycast = noRaycast;
      g.add(m);
    }
    const tankard = new THREE.Group();
    mug(tankard, 0.15, 0, 0.04, 1.2, 'tan', false);
    mergeStatic(tankard);
    tankard.traverse((o) => void (o.raycast = noRaycast));
    g.add(tankard);
    g.position.set(c.x / U, (SURFACE_Y.table ?? 0.82) + 0.008, c.y / U);
    g.rotation.y = (c.x * 7 + c.y * 3) % 6.28;
    return g;
  };

  const sync = (): void => {
    const want = new Map(crumbs().map((c) => [c.key, c]));
    for (const [k, g] of shown) {
      if (want.has(k)) continue;
      root.remove(g);
      shown.delete(k);
    }
    for (const [k, c] of want) {
      if (shown.has(k)) continue;
      const g = make(c);
      shown.set(k, g);
      root.add(g);
    }
  };
  h.store.onChange(sync);
  sync();

  let told = false;
  const wipe = (key: string, toast: boolean): void => {
    if (busy.has(key)) return;
    busy.add(key);
    // The answer to the finger comes at once (the rule follows): the mug is in the hand, a puff over the table.
    const g = shown.get(key);
    if (g?.visible) {
      g.visible = false;
      audio3d.sfx('collect');
      h.particles?.burst('foam', g.position.x, g.position.y + 0.05, g.position.z, 9);
    }
    void h.api.wipeCrumbs(key).then(async (ok) => {
      if (!ok && g) g.visible = true;
      if (ok && toast && !told) {
        told = true;
        h.toast(wipeText());
      }
      await h.store.refresh();
      busy.delete(key);
    });
  };

  return {
    setVisible(on: boolean): void {
      root.visible = on;
    },
    /** The ray is on a used table spot (the tap must not snap to the chair beside it). */
    claims: (ray: THREE.Ray): boolean => under(ray) !== null,
    /** A tap on crumbs: wipes them (the avatar walks over first when out of reach). False = no crumbs there. */
    tap(ray: THREE.Ray): boolean {
      const c = under(ray);
      if (!c) return false;
      if (crumbsInReach(asTidy(), h.me.pos, h.store.view.at).some((x) => x.key === c.key) && !h.me.c.walking) {
        wipe(c.key, true);
        return true;
      }
      void h.api.walk({ x: c.x, y: c.y + 16 }).then((path) => {
        if (path) h.me.follow(path, () => wipe(c.key, true), true);
      });
      return true;
    },
    /** Every frame: walking past crumbs with a loaded tray wipes them (a busy night is never a chore; no toast). */
    update(): void {
      if (h.store.view.tray.length === 0 || crumbs().length === 0) return;
      for (const c of crumbsInReach(asTidy(), h.me.pos, h.store.view.at)) wipe(c.key, false);
    },
  };
}
