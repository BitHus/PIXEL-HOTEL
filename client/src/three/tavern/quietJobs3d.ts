// QUIET JOBS (3D, 23 Dec): the one small job between two guests (shared quietJobs.ts picks it): a slow gold ring at a used table, or in front of the
// low hall fire. The fire burns down by itself; a tap walks over and lays a log on it: flames up, sparks, a crackle, the guests near it cheer.
// Looks only: no gems, no save, never a penalty, never a text. The table's own wipe (and its renown) is tidy3d.ts.
import * as THREE from 'three';
import { emberLevel, emberOnReturn, fireLevel, fireStartAgoMs, quietJob, type GameAPI } from '@pixel-hotel/shared';
import { type HearthAt, nearHearth } from '../room/hearthSide.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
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
/** Device key: when the last log went on (ms since 1970). Looks only, so not in the save. */
const FED_KEY = 'hearthFedAt';
const SPARKS: [number, number, number][] = [[1, 0.68, 0.2], [1, 0.45, 0.13], [1, 0.9, 0.4]];

export interface QuietJobs3dHooks {
  api: GameAPI;
  store: TavernStore;
  scene: THREE.Scene;
  me: OwnAvatar3d;
  particles?: Particles3d;
  storage?: SaveStorage;
  world(): Pick<World, 'hearthAt' | 'hearthBurns' | 'hearthFuel'>;
  /** Something else asks for the player now (a pour, a guide mark, building). */
  busy(): boolean;
  /** The guests near a point (px) cheer. */
  cheer(at: { x: number; y: number }): void;
}

export function setupQuietJobs3d(h: QuietJobs3dHooks) {
  const lastFed = Number(h.storage?.get(FED_KEY)) || null;
  let fedAt = Date.now() - fireStartAgoMs();
  /** YOU LIGHT THE FIRE (23 Dec): home after a while it is embers and the room is dim (since when, ms); null = it burns. */
  let embersAt: number | null = emberOnReturn(lastFed, Date.now()) ? Date.now() : null;
  const fed = (): void => {
    fedAt = Date.now();
    embersAt = null;
    h.storage?.set(FED_KEY, String(fedAt));
  };
  if (lastFed === null) h.storage?.set(FED_KEY, String(fedAt));
  let burnt = true;
  const levelNow = (): number => (embersAt !== null ? emberLevel(Date.now() - embersAt) : fireLevel(Date.now() - fedAt));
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
  const fire = (): HearthAt | null => {
    const w = h.world();
    return w.hearthAt && w.hearthBurns?.() !== false ? w.hearthAt : null;
  };

  const onHearth = (ray: THREE.Ray): HearthAt | null => {
    const at = fire();
    if (!at) return null;
    const [a, b] = [nearHearth(at, -0.4, -1.05), nearHearth(at, 0.75, 1.05)];
    box.min.set(a.x, 0, a.z);
    box.max.set(b.x, 1.5, b.z);
    return ray.intersectsBox(box) ? at : null;
  };

  const feed = (at: HearthAt): void => {
    const wake = embersAt !== null;
    fed();
    logT = LOG_S;
    const in1 = nearHearth(at, 0.42);
    log.position.set(in1.x, 0.75, in1.z);
    log.rotation.z = at.back ? Math.PI / 2 : 0;
    log.visible = true;
    audio3d.toy('fire');
    h.particles?.confetti(in1.x, 0.5, in1.z, wake ? 22 : 12, SPARKS);
    h.cheer({ x: at.x * U, y: at.z * U });
  };

  return {
    setVisible(v: boolean): void {
      on = v;
      if (!v) glow.visible = log.visible = false;
    },
    /** The ray is on the burning hearth (the tap must not snap to the bench before it). */
    claims: (ray: THREE.Ray): boolean => on && onHearth(ray) !== null,
    /** The ray is on a hearth that is only embers: lighting it wins from the bench even while an order waits. */
    wakes: (ray: THREE.Ray): boolean => on && embersAt !== null && onHearth(ray) !== null,
    /** A tap on the burning hearth: walks there and lays a log on. False = not the hearth. */
    tap(ray: THREE.Ray): boolean {
      const at = on ? onHearth(ray) : null;
      if (!at) return false;
      if (Math.hypot(h.me.pos.x / U - at.x, h.me.pos.y / U - at.z) <= REACH) {
        feed(at);
        return true;
      }
      const stand = nearHearth(at, STAND);
      void h.api.walk({ x: stand.x * U, y: stand.z * U }).then((path) => {
        if (path) h.me.follow(path, () => feed(at), true);
      });
      return true;
    },
    update(dt: number, t: number): void {
      const at = fire();
      // The very first fire (the story's hearth step) counts as a fresh log.
      const cold = h.world().hearthAt != null && at === null;
      if (at && !burnt) fed();
      if (cold || at) burnt = !cold;
      const level = levelNow();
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
      const job = quietJob({ crumbs, fire: at ? level : null, embers: embersAt !== null, busy: h.busy() || v.tray.length > 0 || v.guests.some((g) => g.phase === 'order') });
      const c = job?.kind === 'wipe' ? crumbs.find((x) => x.key === job.key) : undefined;
      if (c) {
        glow.position.set(c.x / U, (SURFACE_Y.table ?? 0.82) + 0.05, c.y / U);
        glow.scale.setScalar(0.36);
      } else if (job?.kind === 'log' && at) {
        const by = nearHearth(at, STAND);
        glow.position.set(by.x, 0.09, by.z);
        glow.scale.setScalar(0.5);
      }
      // Fades in and out (no blink between two jobs), then a slow breath.
      shown = THREE.MathUtils.damp(shown, job ? 1 : 0, job ? 3 : 14, dt);
      gold.opacity = shown * (reducedMotion() ? 0.8 : 0.72 + 0.2 * Math.sin(t * 2.6));
      glow.visible = shown > 0.02;
    },
    /** For e2e looks: the fire's level now, and a fire that was fed `ms` ago. */
    level: levelNow,
    embers(): void {
      embersAt = Date.now();
    },
    age(ms: number): void {
      embersAt = null;
      fedAt = Date.now() - ms;
    },
  };
}
