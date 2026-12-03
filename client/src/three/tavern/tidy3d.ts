// D-TR4 + CL-1 WIPE-DOWN (3D). The rule is shared/src/tableTidy.ts; the marks are TavernView.crumbs. This file only shows: a few crumbs on the
// table at a seat a guest left (small flat specks, not pickable), a tap on them (the avatar walks over first when out of reach) and walking past with
// a loaded tray wipe them (GameAPI wipeCrumbs). NEVER required: the seat works as always, skipped crumbs fade by themselves. Renown only.
import * as THREE from 'three';
import { crumbAt, crumbsInReach, wipeText, type Crumb, type GameAPI, type Point } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { U } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Tidy3dHooks {
  api: GameAPI;
  store: TavernStore;
  scene: THREE.Scene;
  toast: Toast;
  me: OwnAvatar3d;
}

/** Speck offsets (world units) and sizes: a small scatter around the seat spot. */
const SPECKS: [number, number, number][] = [
  [0, 0, 0.05],
  [0.09, 0.05, 0.035],
  [-0.08, 0.07, 0.04],
  [0.04, -0.09, 0.03],
  [-0.05, -0.05, 0.03],
];
const noRaycast = (): void => {};

export function setupTidy3d(h: Tidy3dHooks) {
  const root = new THREE.Group();
  h.scene.add(root);
  const geo = new THREE.BoxGeometry(1, 0.012, 1);
  const mat = new THREE.MeshLambertMaterial({ color: 0xc28569 });
  const shown = new Map<string, THREE.Group>();
  /** Seat keys with a wipe on its way (no double calls while the API answers). */
  const busy = new Set<string>();

  const crumbs = (): Crumb[] => h.store.view.crumbs ?? [];
  const asTidy = () => ({ crumbs: crumbs(), fresh: [] });

  const make = (c: Crumb): THREE.Group => {
    const g = new THREE.Group();
    for (const [dx, dz, s] of SPECKS) {
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(s, 1, s);
      m.position.set(dx, 0, dz);
      m.raycast = noRaycast;
      g.add(m);
    }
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

  const wipe = (key: string, toast: boolean): void => {
    if (busy.has(key)) return;
    busy.add(key);
    void h.api.wipeCrumbs(key).then(async (ok) => {
      if (ok && toast) h.toast(wipeText());
      await h.store.refresh();
      busy.delete(key);
    });
  };

  return {
    setVisible(on: boolean): void {
      root.visible = on;
    },
    /** A tap on crumbs: wipes them (the avatar walks over first when out of reach). False = no crumbs there. */
    tap(ground: Point | null): boolean {
      if (!ground) return false;
      const c = crumbAt(asTidy(), ground, h.store.view.at);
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
