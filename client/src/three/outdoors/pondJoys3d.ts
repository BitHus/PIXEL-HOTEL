// D27 SMALL JOYS 2 (IDEAS-14DEC G2) + D25 LITTLE SECRETS at the pond (lakeside / town park): SKIP A STONE from the pebble pile on the
// south bank (tap it: walk up, throw, the stone skips with a ring on every touch, the count and your best on this device), and THE FROG
// on its lily pad (tap it: a croak, a hop, a plop; it climbs back after FROG_AWAY_S). Wraps the lakeside place's tap like duckFeed3d.ts:
// any other tap goes straight on (fishing, trees, benches). Static look = 2 merged meshes (pile, pad + frog), the stone and the rings only
// while a throw flies. Looks only: no GameAPI change, no save, no prize.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { terrainAt, type GameAPI, type PaletteName, type Point, type Room } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { Place3d } from '../game/places3d.ts';
import { hex, reducedMotion, U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { glintGeo } from '../people/blocky/rarityFx.ts';
import { groundY, WATER_Y } from './lakeScene.ts';
import type { Cell2 } from './parkLife.ts';
import {
  FROG_AWAY_S, FROG_HOP_S, FROG_PAD, FROG_PLOP, PILE_PICK_R, pileGlint, rollSkips, SKIP_AIM, SKIP_BEST_KEY, SKIP_MAX, SKIP_PILE, SKIP_REACH, SKIP_STAND, skipLine, skipTouches,
} from './pondJoys.ts';

/** Seconds of the first flight (hand to the first touch) and of the longest hop; later hops are quicker. */
const THROW_S = 0.42;
const HOP_S = 0.3;
const RING_S = 0.9;
/** How near a tap ray must pass the pile or the frog (units). */
const PICK_R = 0.5;

export interface PondJoysHooks {
  api: GameAPI;
  me: OwnAvatar3d;
  toast: Toast;
  scene: THREE.Object3D;
}

const bankY = (p: Cell2): number => groundY(terrainAt({ x: p.x * U, y: p.z * U }));

/** Parts merged into one vertex-coloured geometry. */
function tinted(parts: [THREE.BufferGeometry, PaletteName][]): THREE.BufferGeometry {
  const c = new THREE.Color();
  const geos = parts.map(([g, tone]) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    c.set(hex(tone));
    const cols = new Float32Array(n.getAttribute('position').count * 3);
    for (let i = 0; i < cols.length; i += 3) cols.set([c.r, c.g, c.b], i);
    n.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    n.deleteAttribute('uv');
    return n;
  });
  const out = mergeGeometries(geos)!;
  for (const g of geos) g.dispose();
  return out;
}

function readBest(): number {
  try {
    return Math.max(0, Math.min(SKIP_MAX, Number(globalThis.localStorage?.getItem(SKIP_BEST_KEY)) || 0));
  } catch {
    return 0;
  }
}
function writeBest(n: number): void {
  try {
    globalThis.localStorage?.setItem(SKIP_BEST_KEY, String(n));
  } catch {
    /* private mode: the best lives for this page only */
  }
}

/** The lakeside place (game/lakePlay3d.ts): while a line is out every tap stays the fishing's own. */
export function addPondJoys(place: Place3d & { readonly fishing?: boolean }, h: PondJoysHooks): void {
  const { tap, update, enter, leave } = place;
  const group = new THREE.Group();
  group.name = 'pond-joys';
  const owned: { dispose(): void }[] = [];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  owned.push(mat);

  // The pebble pile: five flat stones on the bank, pale ones on top so the pile reads on the grass (T15C-3: it was hard to find).
  const pileY = bankY(SKIP_PILE);
  const pileGeo = tinted([
    [new THREE.CylinderGeometry(0.17, 0.19, 0.06, 7).translate(0, 0.03, 0), 'steel'],
    [new THREE.CylinderGeometry(0.13, 0.15, 0.05, 7).rotateZ(0.2).translate(0.17, 0.035, 0.08), 'silver'],
    [new THREE.CylinderGeometry(0.12, 0.14, 0.05, 7).rotateX(-0.25).translate(-0.08, 0.085, -0.03), 'white'],
    [new THREE.CylinderGeometry(0.11, 0.13, 0.05, 7).rotateZ(-0.3).translate(-0.17, 0.03, 0.1), 'silver'],
    [new THREE.CylinderGeometry(0.09, 0.11, 0.045, 7).rotateX(0.3).translate(0.06, 0.12, 0.02), 'white'],
  ]);
  owned.push(pileGeo);
  const pile = new THREE.Mesh(pileGeo, mat);
  pile.position.set(SKIP_PILE.x, pileY, SKIP_PILE.z);
  pile.name = 'skip-pile';
  // T15C-3: a faint four-point glint over the pile now and then, so it can be found (one small additive mesh; none under reduced motion).
  const glintMat = new THREE.MeshBasicMaterial({ color: hex('butter'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  owned.push(glintMat);
  const glint = new THREE.Mesh(glintGeo(0.16, 0.3), glintMat);
  glint.position.set(SKIP_PILE.x, pileY + 0.32, SKIP_PILE.z);
  glint.name = 'skip-pile-glint';

  // The lily pad (in the water) and the frog on it.
  const pad = new THREE.Mesh(tinted([[new THREE.CylinderGeometry(0.3, 0.3, 0.02, 10, 1, false, 0.5, Math.PI * 2 - 0.6), 'green']]), mat);
  owned.push(pad.geometry);
  pad.position.set(FROG_PAD.x, WATER_Y + 0.01, FROG_PAD.z);
  const frogGeo = tinted([
    [new THREE.SphereGeometry(1, 8, 6).scale(0.11, 0.08, 0.13).translate(0, 0.07, 0), 'green'],
    [new THREE.SphereGeometry(0.035, 6, 4).translate(-0.05, 0.14, 0.07), 'white'],
    [new THREE.SphereGeometry(0.035, 6, 4).translate(0.05, 0.14, 0.07), 'white'],
    [new THREE.SphereGeometry(0.018, 5, 3).translate(-0.05, 0.145, 0.1), 'ink'],
    [new THREE.SphereGeometry(0.018, 5, 3).translate(0.05, 0.145, 0.1), 'ink'],
    [new THREE.BoxGeometry(0.06, 0.03, 0.12).translate(-0.1, 0.02, -0.03), 'forest'],
    [new THREE.BoxGeometry(0.06, 0.03, 0.12).translate(0.1, 0.02, -0.03), 'forest'],
  ]);
  owned.push(frogGeo);
  const frog = new THREE.Mesh(frogGeo, mat);
  frog.name = 'pond-frog';
  const frogHome = new THREE.Vector3(FROG_PAD.x, WATER_Y + 0.02, FROG_PAD.z);
  const frogIn = new THREE.Vector3(FROG_PLOP.x, WATER_Y - 0.05, FROG_PLOP.z);
  frog.position.copy(frogHome);
  frog.rotation.y = Math.atan2(SKIP_STAND.x - FROG_PAD.x, SKIP_STAND.z - FROG_PAD.z);
  group.add(pile, glint, pad, frog);

  // The flying stone and the rings (shown only while a throw is on).
  const stoneMat = new THREE.MeshStandardMaterial({ color: hex('steel'), roughness: 0.6 });
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.03, 7), stoneMat);
  owned.push(stoneMat, stone.geometry);
  stone.visible = false;
  const ringGeo = new THREE.RingGeometry(0.1, 0.15, 18).rotateX(-Math.PI / 2);
  owned.push(ringGeo);
  const rings = Array.from({ length: SKIP_MAX + 1 }, () => {
    const m = new THREE.MeshBasicMaterial({ color: hex('white'), transparent: true, depthWrite: false });
    owned.push(m);
    const r = new THREE.Mesh(ringGeo, m);
    r.visible = false;
    return { r, m, age: -1 };
  });
  group.add(stone, ...rings.map((x) => x.r));

  const ring = (at: Cell2, big = 1): void => {
    const free = rings.find((x) => x.age < 0) ?? rings[0]!;
    free.age = 0;
    free.r.position.set(at.x, WATER_Y + 0.015, at.z);
    free.r.userData.big = big;
    free.r.visible = true;
  };

  /** The throw in flight: the points (hand, then each touch), the leg now and its progress. */
  let flight: { pts: THREE.Vector3[]; leg: number; k: number; skips: number } | null = null;
  /** The frog: 'pad' sitting, 'hop' into the water (k 0..1), 'away' under water (s left), 'back' climbing up (k 0..1). */
  let frogState: { s: 'pad' | 'hop' | 'away' | 'back'; k: number } = { s: 'pad', k: 0 };
  let busy = false;
  let shown = false;
  const tmp = new THREE.Vector3();

  const near = (ray: THREE.Raycaster, p: THREE.Vector3, r = PICK_R): boolean => ray.ray.distanceSqToPoint(p) < r * r;

  function throwStone(): void {
    const at = h.me.c.root.position;
    const skips = rollSkips(Math.random);
    const touches = skipTouches({ x: at.x, z: at.z }, SKIP_AIM, skips);
    h.me.c.face(Math.atan2(SKIP_AIM.x - at.x, SKIP_AIM.z - at.z));
    if (!reducedMotion()) h.me.c.gesture('swing', 380);
    const pts = [new THREE.Vector3(at.x, at.y + 0.9, at.z), ...touches.map((p) => new THREE.Vector3(p.x, WATER_Y + 0.02, p.z))];
    if (pts.length < 2) pts.push(new THREE.Vector3(SKIP_AIM.x, WATER_Y, SKIP_AIM.z));
    flight = { pts, leg: 0, k: 0, skips: Math.max(1, touches.length) };
    stone.position.copy(pts[0]!);
    stone.visible = true;
  }

  function land(): void {
    const n = flight?.skips ?? 1;
    flight = null;
    stone.visible = false;
    const best = readBest();
    if (n > best) writeBest(n);
    h.toast(skipLine(n, best));
  }

  function stepFlight(dt: number): void {
    if (!flight) return;
    const { pts } = flight;
    const dur = flight.leg === 0 ? THROW_S : Math.max(0.12, HOP_S * 0.82 ** (flight.leg - 1));
    flight.k += dt / dur;
    while (flight && flight.k >= 1) {
      flight.k -= 1;
      flight.leg++;
      const touch = pts[flight.leg]!;
      ring(touch, flight.leg === pts.length - 1 ? 1.4 : 1);
      if (flight.leg === 1 || flight.leg === pts.length - 1) audio3d.sfx('splash');
      if (flight.leg >= pts.length - 1) return land();
    }
    if (!flight) return;
    const a = pts[flight.leg]!;
    const b = pts[flight.leg + 1]!;
    const k = flight.k;
    stone.position.lerpVectors(a, b, k);
    const lift = flight.leg === 0 ? 0.5 : 0.28 * a.distanceTo(b);
    stone.position.y += Math.sin(k * Math.PI) * lift;
    stone.rotation.y += dt * 25;
  }

  function stepRings(dt: number): void {
    for (const x of rings) {
      if (x.age < 0) continue;
      x.age += dt;
      const k = x.age / RING_S;
      if (k >= 1) {
        x.age = -1;
        x.r.visible = false;
        continue;
      }
      x.r.scale.setScalar((1 + k * 3) * (x.r.userData.big as number));
      x.m.opacity = 0.8 * (1 - k);
    }
  }

  function stepFrog(dt: number, t: number): void {
    const f = frogState;
    if (f.s === 'pad') {
      frog.position.copy(frogHome);
      // A slow breath (the throat swells now and then); still under reduced motion.
      const puff = reducedMotion() ? 0 : Math.max(0, Math.sin(t * 1.3)) ** 8 * 0.12;
      frog.scale.set(1 + puff, 1 + puff * 0.4, 1);
      return;
    }
    if (f.s === 'hop') {
      f.k = Math.min(1, f.k + dt / FROG_HOP_S);
      frog.position.lerpVectors(frogHome, frogIn, f.k);
      frog.position.y += Math.sin(f.k * Math.PI) * 0.45;
      if (f.k >= 1) {
        ring(FROG_PLOP, 1.2);
        audio3d.sfx('splash');
        frog.visible = false;
        frogState = { s: 'away', k: FROG_AWAY_S };
      }
      return;
    }
    if (f.s === 'away') {
      f.k -= dt;
      if (f.k <= 0) {
        frogState = { s: 'back', k: 0 };
        frog.visible = true;
      }
      return;
    }
    // Back up onto the pad: it rises out of the water by the pad's edge.
    f.k = Math.min(1, f.k + dt / 0.6);
    tmp.copy(frogHome);
    tmp.y -= (1 - f.k) * 0.18;
    frog.position.copy(tmp);
    frog.scale.setScalar(0.7 + 0.3 * f.k);
    if (f.k >= 1) frogState = { s: 'pad', k: 0 };
  }

  const pileAt = new THREE.Vector3(SKIP_PILE.x, pileY + 0.08, SKIP_PILE.z);
  const frogAt = new THREE.Vector3(FROG_PAD.x, WATER_Y + 0.1, FROG_PAD.z);

  place.tap = (ray: THREE.Raycaster, ground: Point | null): boolean => {
    if (place.fishing) return tap.call(place, ray, ground);
    if (shown && frogState.s === 'pad' && near(ray, frogAt)) {
      audio3d.joy('frog');
      frogState = { s: 'hop', k: 0 };
      return true;
    }
    if (!shown || !near(ray, pileAt, PILE_PICK_R)) return tap.call(place, ray, ground);
    if (busy || flight) return true;
    busy = true;
    void (async () => {
      const p = h.me.pos;
      if (Math.hypot(p.x / U - SKIP_STAND.x, p.y / U - SKIP_STAND.z) > SKIP_REACH) {
        const path = await h.api.walk({ x: SKIP_STAND.x * U, y: SKIP_STAND.z * U });
        if (!path) return void h.toast('You cannot reach the pebbles from here.');
        await new Promise<void>((done) => h.me.follow(path, () => done(), true));
      }
      throwStone();
    })().finally(() => (busy = false));
    return true;
  };

  place.update = (dt: number, t: number, yaw: number): void => {
    update.call(place, dt, t, yaw);
    if (!shown) return;
    const d = Math.min(dt, 0.1);
    stepFlight(d);
    stepRings(d);
    stepFrog(d, t);
    // The pile's glint: a soft twinkle every few seconds (pileGlint), turned toward the camera's yaw; still and faint under reduced motion.
    const g = reducedMotion() ? 0.35 : pileGlint(t);
    glintMat.opacity = 0.85 * g;
    glint.visible = g > 0.01 && !flight;
    glint.scale.setScalar(0.6 + 0.6 * g);
    glint.rotation.y = yaw;
  };

  place.enter = (room: Room): void => {
    enter?.call(place, room);
    if (!shown) h.scene.add(group);
    shown = true;
  };

  place.leave = (): void => {
    leave?.call(place);
    shown = false;
    flight = null;
    stone.visible = false;
    for (const x of rings) {
      x.age = -1;
      x.r.visible = false;
    }
    frogState = { s: 'pad', k: 0 };
    frog.visible = true;
    group.removeFromParent();
  };

  /** Never freed: the lakeside place lives as long as the page (like the ducks' feeding). */
  void owned;
}
