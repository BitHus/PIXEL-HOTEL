// QUIET JOBS (3D, 23 Dec): the one small job between two guests (shared quietJobs.ts picks it): a slow gold ring at a used table, or in front of the
// low hall fire. The fire burns down by itself; a tap walks over and lays a log on it: flames up, sparks, a crackle, the guests near it cheer.
// Looks only: no gems, no save, never a penalty, never a text. The table's own wipe (and its renown) is tidy3d.ts.
import * as THREE from 'three';
import { fireLevel, fireStartAgoMs, quietJob, type GameAPI } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import type { Particles3d } from '../core/particles3d.ts';
import { hex, reducedMotion, U } from '../kit.ts';
import { SURFACE_Y } from '../models.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { World } from '../world.ts';
import type { TavernStore } from './tavernStore.ts';

/** The avatar lays the log from this near (units); it walks to this far in front of the hearth's wall. */
const REACH = 1.9;
const STAND = 1.35;
/** The log lies in the fire this long (s) and drops in over DROP_S. */
const LOG_S = 9;
const DROP_S = 0.28;
const SPARKS: [number, number, number][] = [[1, 0.68, 0.2], [1, 0.45, 0.13], [1, 0.9, 0.4]];

export interface QuietJobs3dHooks {
  api: GameAPI;
  store: TavernStore;
  scene: THREE.Scene;
  me: OwnAvatar3d;
  particles?: Particles3d;
  world(): Pick<World, 'hearthAt' | 'hearthBurns' | 'hearthFuel'>;
  /** Something else asks for the player now (a pour, a guide mark, building). */
  busy(): boolean;
  /** The guests near a point (px) cheer. */
  cheer(at: { x: number; y: number }): void;
}

export function setupQuietJobs3d(h: QuietJobs3dHooks) {
  let fedAt = Date.now() - fireStartAgoMs();
  let on = true;
  const glow = new THREE.Group();
  const gold = new THREE.MeshBasicMaterial({ color: hex('gold'), transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 28), gold);
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 2;
  ring.raycast = () => {};
  glow.add(ring);
  glow.visible = false;
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.62, 8), new THREE.MeshLambertMaterial({ color: hex('walnut') }));
  log.rotation.x = Math.PI / 2;
  log.visible = false;
  log.raycast = () => {};
  h.scene.add(glow, log);
  let logT = 0;
  let shown = 0;
  const box = new THREE.Box3();

  /** The lit hall fire of this room (floor point, units), or null. */
  const fire = (): { x: number; z: number } | null => {
    const w = h.world();
    return w.hearthAt && w.hearthBurns?.() !== false ? w.hearthAt : null;
  };

  const onHearth = (ray: THREE.Ray): { x: number; z: number } | null => {
    const at = fire();
    if (!at) return null;
    box.min.set(at.x - 0.4, 0, at.z - 1.05);
    box.max.set(at.x + 0.75, 1.5, at.z + 1.05);
    return ray.intersectsBox(box) ? at : null;
  };

  const feed = (at: { x: number; z: number }): void => {
    fedAt = Date.now();
    logT = LOG_S;
    log.position.set(at.x + 0.42, 0.75, at.z);
    log.visible = true;
    audio3d.toy('fire');
    h.particles?.confetti(at.x + 0.5, 0.5, at.z, 12, SPARKS);
    h.cheer({ x: at.x * U, y: at.z * U });
  };

  return {
    setVisible(v: boolean): void {
      on = v;
      if (!v) glow.visible = log.visible = false;
    },
    /** The ray is on the burning hearth (the tap must not snap to the bench before it). */
    claims: (ray: THREE.Ray): boolean => on && onHearth(ray) !== null,
    /** A tap on the burning hearth: walks there and lays a log on. False = not the hearth. */
    tap(ray: THREE.Ray): boolean {
      const at = on ? onHearth(ray) : null;
      if (!at) return false;
      if (Math.hypot(h.me.pos.x / U - at.x, h.me.pos.y / U - at.z) <= REACH) {
        feed(at);
        return true;
      }
      void h.api.walk({ x: (at.x + STAND) * U, y: at.z * U }).then((path) => {
        if (path) h.me.follow(path, () => feed(at), true);
      });
      return true;
    },
    update(dt: number, t: number): void {
      const at = fire();
      const level = fireLevel(Date.now() - fedAt);
      h.world().hearthFuel?.(level, dt);
      if (!on) return;
      if (log.visible) {
        logT -= dt;
        const drop = Math.min(1, (LOG_S - logT) / DROP_S);
        log.position.y = 0.75 - 0.55 * drop * drop;
        log.scale.setScalar(Math.min(1, Math.max(0.01, logT / 2)));
        log.visible = logT > 0 && at !== null;
      }
      const v = h.store.view;
      const crumbs = v.crumbs ?? [];
      const job = quietJob({ crumbs, fire: at ? level : null, busy: h.busy() || v.tray.length > 0 || v.guests.some((g) => g.phase === 'order') });
      const c = job?.kind === 'wipe' ? crumbs.find((x) => x.key === job.key) : undefined;
      if (c) {
        glow.position.set(c.x / U, (SURFACE_Y.table ?? 0.82) + 0.05, c.y / U);
        glow.scale.setScalar(0.36);
      } else if (job?.kind === 'log' && at) {
        glow.position.set(at.x + STAND, 0.09, at.z);
        glow.scale.setScalar(0.5);
      }
      // Fades in and out (no blink between two jobs), then a slow breath.
      shown = THREE.MathUtils.damp(shown, job ? 1 : 0, job ? 3 : 14, dt);
      gold.opacity = shown * (reducedMotion() ? 0.8 : 0.72 + 0.2 * Math.sin(t * 2.6));
      glow.visible = shown > 0.02;
    },
    /** For e2e looks: the fire's level now, and a fire that was fed `ms` ago. */
    level: (): number => fireLevel(Date.now() - fedAt),
    age(ms: number): void {
      fedAt = Date.now() - ms;
    },
  };
}
