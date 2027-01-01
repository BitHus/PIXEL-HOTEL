// D20 MIDWINTER NOW on the castle square (ROADMAP D20, IDEAS-14DEC R6; rules shared/src/snowPlay.ts). LOOK ONLY: no damage, no reward, no
// money, nothing saved, no GameAPI call. Only while a season brings snow: Midwinter, January (GameAPI.getSeason = the season helper with the time passed in).
// SNOWBALLS: press and HOLD the Snowball button (moving stays on the stick / WASD / tap: acting is its own button) to charge; a dotted arc
// shows where it lands; let go to throw the way you face. It splats softly on a townsperson, a stall or a wall, or in the snow (rate-limited).
// THE SNOWMAN: a snow pile near the arrival; three taps on it (you walk over first) roll the big ball, stack the body, put the head on; a
// fourth gives it a hat you own, and every tap after that the next one (a look, nothing leaves the bag). Gone when you leave the square.
// Cost (only in the season, only on the square): pile + snowman 2 meshes, the ball 1, the aim dots 1 and the splat 1 instanced mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import './snow3d.css';
import {
  BUILD_CELL, getClothing, gridSolid, nextSnowmanHat, ownedClothing, snowArc, snowArcAt, snowCanThrow, snowCharge, snowFlight, snowmanHats, snowmanTap, snowPileSpot, snowThrown,
  SNOW_PILE_FROM_ARRIVAL, SNOWMAN_STAGES, squareArrival, squareGrid,
  type GameAPI, type PaletteName, type Point, type SnowArc, type SnowHit, type SnowmanStage, type SquareScene,
} from '@pixel-hotel/shared';
import { actionKey, el } from '../../ui/dom.ts';
import { secondFace } from '../core/handButton3d.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { hex, reducedMotion, U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';

/** The aim arc's dots and the splat's puffs (instances). */
export const AIM_DOTS = 9;
export const SPLAT_PUFFS = 8;
const SPLAT_S = 0.55;
const BALL_R = 0.07;
/** The pile's tap radius (world units, around its middle). */
const PILE_HIT_R = 0.55;

const SNOW = new THREE.Color('#f4f8ff');
const SNOW_SHADE = new THREE.Color('#cfdcef');
const COAL = new THREE.Color('#262b44');
const CARROT = new THREE.Color('#f77622');

/** One part of the snowman as a coloured, non-indexed geometry (merged with the others). */
function part(g: THREE.BufferGeometry, c: THREE.Color, x: number, y: number, z: number, rx = 0): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  if (ng !== g) g.dispose();
  ng.deleteAttribute('uv');
  if (rx !== 0) ng.rotateX(rx);
  ng.translate(x, y, z);
  const n = ng.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return ng;
}

/** The pile (always) and the snowman up to `stage`, with an optional hat colour. One geometry, vertex coloured; built at the origin. */
export function snowmanGeometry(stage: SnowmanStage, hat: string | null, manDx: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // The pile: a low mound and two lumps (smaller as the snowman grows).
  const left = 1 - stage / (SNOWMAN_STAGES + 1);
  const mound = part(new THREE.SphereGeometry(0.42 * (0.6 + 0.4 * left), 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), SNOW_SHADE, 0, 0, 0);
  mound.scale(1, 0.55, 1);
  parts.push(mound, part(new THREE.IcosahedronGeometry(0.12 * left + 0.05, 0), SNOW, 0.22, 0.06, 0.12), part(new THREE.IcosahedronGeometry(0.1 * left + 0.04, 0), SNOW, -0.2, 0.05, -0.1));
  const [r1, r2, r3] = [0.3, 0.22, 0.16];
  const y1 = r1 * 0.92;
  const y2 = y1 + r1 * 0.8 + r2 * 0.85;
  const y3 = y2 + r2 * 0.8 + r3 * 0.9;
  if (stage >= 1) parts.push(part(new THREE.SphereGeometry(r1, 12, 8), SNOW, manDx, y1, 0));
  if (stage >= 2) {
    parts.push(part(new THREE.SphereGeometry(r2, 12, 8), SNOW, manDx, y2, 0));
    for (const b of [0.08, -0.02]) parts.push(part(new THREE.IcosahedronGeometry(0.025, 0), COAL, manDx, y2 + b, r2 * 0.97));
  }
  if (stage >= 3) {
    parts.push(part(new THREE.SphereGeometry(r3, 12, 8), SNOW, manDx, y3, 0));
    for (const ex of [-0.055, 0.055]) parts.push(part(new THREE.IcosahedronGeometry(0.022, 0), COAL, manDx + ex, y3 + 0.04, r3 * 0.9));
    parts.push(part(new THREE.ConeGeometry(0.03, 0.14, 6), CARROT, manDx, y3 - 0.01, r3 + 0.06, Math.PI / 2));
    if (hat) {
      const c = new THREE.Color(hat);
      parts.push(part(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 10), c, manDx, y3 + r3 * 0.78, 0));
      parts.push(part(new THREE.CylinderGeometry(0.1, 0.11, 0.13, 10), c, manDx, y3 + r3 * 0.78 + 0.075, 0));
    }
  }
  const g = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  g.computeVertexNormals();
  return g;
}

export interface SnowPlayHooks {
  api: GameAPI;
  ui: HTMLElement;
  toast: Toast;
  me: OwnAvatar3d;
  /** The 3D parent of the square's props (the scene). */
  parent(): THREE.Object3D;
  /** Walk to a spot, then run `then` (the square's walkThen). */
  walkThen(to: Point, then: (() => void) | null): void;
  /** The feet of the townsfolk now (px; the splat targets). */
  folkAt(): Point[];
}

export function createSnowPlay3d(h: SnowPlayHooks) {
  const group = new THREE.Group();
  group.name = 'square-snow-play';
  const snowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const man = new THREE.Mesh(new THREE.BufferGeometry(), snowMat);
  man.castShadow = true;
  man.receiveShadow = true;
  const ballMat = new THREE.MeshStandardMaterial({ color: SNOW, roughness: 0.9, metalness: 0 });
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(BALL_R, 1), ballMat);
  ball.visible = false;
  // VISUAL 18 DEC: bigger warm aim dots: small white ones vanished among the snow flecks on the square (seen at 412 px: no arc at all).
  const dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: hex('butter'), transparent: true, opacity: 0.9, depthWrite: false }), AIM_DOTS);
  dots.visible = false;
  dots.frustumCulled = false;
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), ballMat, SPLAT_PUFFS);
  puffs.visible = false;
  puffs.frustumCulled = false;
  for (const m of [ball, dots, puffs]) m.castShadow = false;
  for (const m of [man, ball, dots, puffs]) m.raycast = () => {};
  group.add(man, ball, dots, puffs);

  // The Snowball button (core/handButton3d.css).
  const wrap = el('div', 'hb3d sn3d');
  wrap.hidden = true;
  const btn = el('button', 'sn3d-throw');
  btn.type = 'button';
  btn.title = 'Snowball [G]: hold to throw further, let go to throw';
  btn.setAttribute('aria-label', 'Snowball');
  secondFace(btn, 'snowball', 'Snow'); // the second button's place: the hand button beside it stays free for what you stand at
  btn.append(el('span', 'key-hint', 'G'));
  wrap.append(btn);
  h.ui.append(wrap);

  let on = false;
  let scene: SquareScene | null = null;
  let solid: (p: Point) => boolean = () => false;
  let spot: { pile: Point; man: Point; stand: Point } | null = null;
  let stage: SnowmanStage = 0;
  /** The hats the snowman may try on (clothing ids, one per colour) and the one on his head (null = bare). */
  let hats: string[] = [];
  let hatOn: string | null = null;
  const hatColor = (id: string): string => {
    const c = getClothing(id)?.icon.colors?.[0] as PaletteName | undefined;
    return c ? hex(c) : '#5a3a2a';
  };
  let doneSaid = false;
  let restSaid = false;
  let times: number[] = [];
  let holdFrom: number | null = null;
  let flight: { arc: SnowArc; hit: SnowHit; t: number } | null = null;
  let splat: { at: THREE.Vector3; t: number; dirs: THREE.Vector3[] } | null = null;
  const m4 = new THREE.Matrix4();
  const v = new THREE.Vector3();

  const facing = (): Point => {
    const yaw = h.me.c.root.rotation.y;
    return { x: Math.sin(yaw), y: Math.cos(yaw) };
  };
  const arcNow = (charge: number): SnowArc => snowArc(h.me.pos, facing(), charge);

  function rebuildMan(): void {
    man.geometry.dispose();
    man.geometry = spot ? snowmanGeometry(stage, hatOn ? hatColor(hatOn) : null, (spot.man.x - spot.pile.x) / U) : new THREE.BufferGeometry();
    if (spot) man.position.set(spot.pile.x / U, 0, spot.pile.y / U);
    man.visible = spot !== null;
  }

  function release(): void {
    if (holdFrom === null) return;
    const held = performance.now() - holdFrom;
    cancelCharge();
    const now = Date.now();
    if (!on || !scene || flight || !snowCanThrow(times, now)) return;
    times = snowThrown(times, now);
    const arc = arcNow(snowCharge(held));
    flight = { arc, hit: snowFlight(arc, solid, h.folkAt()), t: 0 };
    ball.visible = true;
    audio3d.sfx('cast', 1);
  }

  let source: number | 'key' | null = null;
  function charge(input: number | 'key'): void {
    if (!on || !scene || source !== null) return;
    if (!snowCanThrow(times, Date.now()) || flight) {
      if (!restSaid) {
        restSaid = true;
        h.toast('Packing the next snowball...');
      }
      return;
    }
    source = input;
    holdFrom = performance.now();
    btn.classList.add('charging');
  }
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.button !== 0) return;
    charge(e.pointerId);
    if (source === e.pointerId) btn.setPointerCapture?.(e.pointerId);
  });
  btn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (source === e.pointerId) release();
  });
  function cancelCharge(): void {
    source = null;
    holdFrom = null;
    btn.classList.remove('charging');
    dots.visible = false;
  }
  btn.addEventListener('pointercancel', (e) => {
    if (source === e.pointerId) cancelCharge();
  });
  globalThis.addEventListener?.('keydown', (e) => {
    if (on && actionKey(e, 'g', btn)) charge('key');
  });
  globalThis.addEventListener?.('keyup', (e) => {
    if (source !== 'key' || e.key.toLowerCase() !== 'g') return;
    if (actionKey(e, 'g', btn)) release();
    else cancelCharge();
  });
  globalThis.addEventListener?.('blur', cancelCharge);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());

  function startSplat(at: { x: number; y: number; h: number }): void {
    audio3d.sfx('scoop', 1);
    const dirs = Array.from({ length: SPLAT_PUFFS }, (_x, i) => {
      const a = (i / SPLAT_PUFFS) * Math.PI * 2 + 0.3;
      return new THREE.Vector3(Math.cos(a) * 0.9, 0.9 + (i % 3) * 0.35, Math.sin(a) * 0.9);
    });
    splat = { at: new THREE.Vector3(at.x / U, Math.max(0.05, at.h / U), at.y / U), t: 0, dirs };
    puffs.visible = true;
  }

  function drawSplat(dt: number): void {
    if (!splat) return;
    splat.t += dt;
    const k = splat.t / SPLAT_S;
    if (k >= 1) {
      splat = null;
      puffs.visible = false;
      return;
    }
    const still = reducedMotion();
    for (let i = 0; i < SPLAT_PUFFS; i++) {
      const d = splat.dirs[i]!;
      const s = still ? 0.8 : 1.2 * (1 - k) + 0.2;
      const tt = still ? 0.06 : splat.t;
      v.set(splat.at.x + d.x * tt, Math.max(0.03, splat.at.y + d.y * tt - 4.5 * tt * tt), splat.at.z + d.z * tt);
      m4.makeScale(s, s, s).setPosition(v);
      puffs.setMatrixAt(i, m4);
    }
    puffs.instanceMatrix.needsUpdate = true;
  }

  function drawAim(): void {
    if (holdFrom === null) return;
    const arc = arcNow(snowCharge(performance.now() - holdFrom));
    const hit = snowFlight(arc, solid, h.folkAt());
    for (let i = 0; i < AIM_DOTS; i++) {
      const p = snowArcAt(arc, (hit.k * (i + 1)) / AIM_DOTS);
      m4.makeTranslation(p.x / U, p.h / U, p.y / U);
      dots.setMatrixAt(i, m4);
    }
    dots.instanceMatrix.needsUpdate = true;
    dots.visible = true;
  }

  function drawFlight(dt: number): void {
    if (!flight) return;
    flight.t += dt;
    const k = Math.min(flight.hit.k, (flight.t * 1000) / flight.arc.ms);
    const p = snowArcAt(flight.arc, k);
    ball.position.set(p.x / U, p.h / U, p.y / U);
    if (k >= flight.hit.k) {
      ball.visible = false;
      startSplat(flight.hit.at);
      flight = null;
    }
  }

  /** The snowman's next part: walk to the pile first, then add it. */
  function build(): void {
    if (!spot) return;
    const s = spot;
    const step = (): void => {
      h.me.c.face(Math.atan2(s.pile.x - h.me.pos.x, s.pile.y - h.me.pos.y));
      if (stage < SNOWMAN_STAGES) {
        stage = snowmanTap(stage);
        audio3d.sfx('scoop', 0.8);
        h.toast(`Snowman ${stage} of ${SNOWMAN_STAGES}. ` + (stage === 1 ? 'Tap again for the body.' : stage === 2 ? 'Tap again for the head.' : hats.length > 0 ? 'Tap again to give it your hat.' : 'Your snowman stands.'));
      } else if (hats.length > (hatOn ? 1 : 0)) {
        const first = hatOn === null;
        hatOn = nextSnowmanHat(hats, hatOn);
        audio3d.sfx('place', 1);
        // One line for the first hat; after that the colour says it.
        if (first) h.toast(`It wears your ${getClothing(hatOn!)?.name ?? 'hat'} (only a look).${hats.length > 1 ? ' Tap again for another hat.' : ''}`);
      } else if (!doneSaid) {
        doneSaid = true;
        h.toast('Your snowman is done. It melts when you leave the square.');
      }
      rebuildMan();
    };
    if (Math.hypot(h.me.pos.x - s.stand.x, h.me.pos.y - s.stand.y) <= BUILD_CELL * 1.6) step();
    else h.walkThen(s.stand, step);
  }

  const ray0 = new THREE.Vector3();
  function hitsPile(ray: THREE.Raycaster): boolean {
    if (!on || !spot) return false;
    const c = ray0.set((spot.pile.x + spot.man.x) / 2 / U, 0.35, (spot.pile.y + spot.man.y) / 2 / U);
    return ray.ray.distanceSqToPoint(c) <= PILE_HIT_R * PILE_HIT_R * 2;
  }

  return {
    /** The market booth changed while snow still lies. Keep the snowman and hat. */
    refreshGrid(next: SquareScene): void {
      scene = next;
      solid = gridSolid(squareGrid(next));
    },
    /** Onto the square: the pile and the button while the season is on. `season` = GameAPI.getSeason() !== null. */
    async enter(next: SquareScene, season: boolean): Promise<void> {
      on = season;
      scene = next;
      stage = 0;
      hatOn = null;
      doneSaid = false;
      restSaid = false;
      flight = null;
      splat = null;
      wrap.hidden = !on;
      if (!on) return;
      const grid = squareGrid(next);
      solid = gridSolid(grid);
      const a = squareArrival();
      spot = snowPileSpot(grid, { x: a.x + SNOW_PILE_FROM_ARRIVAL.dc * BUILD_CELL, y: a.y + SNOW_PILE_FROM_ARRIVAL.dr * BUILD_CELL });
      try {
        const p = await h.api.getPlayer();
        hats = snowmanHats(ownedClothing(p)); // GameAPI has no look getter: in the order you own them (the worn one is owned too)
      } catch {
        hats = [];
      }
      if (!on) return; // left the square while the player was read
      h.parent().add(group);
      rebuildMan();
    },
    /** A tap on the pile or the snowman builds; false = not ours. */
    tap(ray: THREE.Raycaster): boolean {
      if (!hitsPile(ray)) return false;
      build();
      return true;
    },
    claims: (ray: THREE.Raycaster): boolean => hitsPile(ray),
    update(dt: number): void {
      if (!on) return;
      drawAim();
      drawFlight(dt);
      drawSplat(dt);
    },
    /** Off the square: the snowman melts, the button goes. */
    leave(): void {
      on = false;
      scene = null;
      spot = null;
      stage = 0;
      hatOn = null;
      cancelCharge();
      flight = null;
      splat = null;
      ball.visible = false;
      dots.visible = false;
      puffs.visible = false;
      wrap.hidden = true;
      group.removeFromParent();
      rebuildMan();
    },
    /** Tests / e2e: the parts and the state. */
    get state(): { on: boolean; stage: SnowmanStage; hatOn: boolean; flying: boolean; throws: number } {
      return { on, stage, hatOn: hatOn !== null, flying: flight !== null, throws: times.length };
    },
    parts: { group, man, ball, dots, puffs, button: btn },
    /** Tests: hold for `ms`, then let go (the button's own path). */
    throwFor(ms: number): void {
      holdFrom = performance.now() - ms;
      release();
    },
  };
}

export type SnowPlay3d = ReturnType<typeof createSnowPlay3d>;
