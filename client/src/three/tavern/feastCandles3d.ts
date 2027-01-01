// MIDWINTER FEAST CANDLES in 3D (rules of the moment: feastCandles.ts; the pine centrepieces: tableCandles3d.ts). The side flames of every
// table are ONE instanced mesh, the warm halo round them a second one (no point light: the indoor light rig is untouched). A new flame pops up with a few gold flecks;
// a ready table's three flames breathe and throw a fleck now and then. Reduced motion: flames stand still, no flecks.
import * as THREE from 'three';
import type { Point } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { hex, reducedMotion, U } from '../kit.ts';
import type { Particles3d } from '../core/particles3d.ts';
import { FEAST_CANDLES, FeastCount, feastTableAt } from './feastCandles.ts';
import { SIDE_FLAME_Y, type TableCandles3d } from './tableCandles3d.ts';

const FLECKS: [number, number, number][] = [[0.99, 0.91, 0.38], [0.98, 0.68, 0.2], [0.96, 0.92, 0.8]];
/** A tap this near a ready centrepiece (world units) is meant for it. */
const TAP_R = 0.5;
const POP_S = 0.45;
const FLECK_S = 2.4;
/** The words come after the 'Served!' line had its time (one text at a time). */
const HINT_MS = 3600;
/** After a toast the three candles flare and burn on this long (s) before the side ones go out. */
const REST_S = 6;
/** The halo's radius (world units) and strength with 2 and 3 candles lit. */
const HALO = [{ r: 0.6, k: 0.4 }, { r: 1, k: 0.65 }] as const;

function haloTexture(): THREE.DataTexture {
  const n = 48;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.min(1, Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2));
      data.set([255, 255, 255, Math.round(255 * (1 - d) ** 2)], (y * n + x) * 4);
    }
  const tex = new THREE.DataTexture(data, n, n);
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export interface FeastHooks {
  scene: THREE.Scene;
  candles: TableCandles3d;
  particles?: Particles3d;
  say(text: string): void;
  /** True while the first-steps guide teaches: the candles count on, without a word (it says its line later). */
  quiet?(): boolean;
  /** Walk to the table at this point (px), then run `then`. */
  walkTo(uid: number, then: () => void): void;
  /** You raise your mug to the table at `at` (px); its guests answer. */
  raise(at: Point): void;
}

export class FeastCandles3d {
  readonly count = new FeastCount();
  private readonly flames: THREE.InstancedMesh;
  private readonly halos: THREE.InstancedMesh;
  private readonly facing = new THREE.Quaternion();
  private readonly tint = new THREE.Color();
  /** Tables that drank their toast: when (s). */
  private readonly restFrom = new Map<number, number>();
  private readonly bornAt = new Map<string, number>();
  private readonly m4 = new THREE.Matrix4();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private on = false;
  private shown = true;
  private hinted = false;
  private hintTimer: ReturnType<typeof setTimeout> | undefined;
  private fleckAt = 0;
  private now = 0;

  constructor(private readonly h: FeastHooks) {
    this.flames = new THREE.InstancedMesh(new THREE.SphereGeometry(0.066, 8, 6).translate(0, 0.02, 0), new THREE.MeshBasicMaterial({ color: hex('butter'), toneMapped: false }), 64);
    this.flames.name = 'midwinter-feast-flames';
    this.flames.count = 0;
    this.flames.frustumCulled = false;
    this.flames.raycast = () => {};
    this.halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 32);
    this.halos.name = 'midwinter-feast-halos';
    this.halos.count = 0;
    this.halos.frustumCulled = false;
    this.halos.renderOrder = 4;
    this.halos.raycast = () => {};
    // The halo faces whatever camera draws it.
    this.halos.onBeforeRender = (_r, _s, camera) => void this.facing.copy(camera.quaternion);
    h.scene.add(this.flames, this.halos);
  }

  setSeason(on: boolean): void {
    this.on = on;
    if (!on) this.reset();
  }

  setVisible(on: boolean): void {
    this.shown = on;
    this.flames.visible = this.halos.visible = on;
    if (!on) clearTimeout(this.hintTimer);
  }

  private reset(): void {
    this.count.clear();
    this.bornAt.clear();
    this.restFrom.clear();
    this.flames.count = this.halos.count = 0;
    clearTimeout(this.hintTimer);
  }

  /** An order reached the guest or plate at `at` (px). */
  served(at: Point): void {
    if (!this.on) return;
    const uid = feastTableAt(at, this.h.candles.tables);
    if (uid === null) return;
    if (this.restFrom.has(uid)) this.rest(uid); // an order right after the toast already counts for the next one
    if (this.count.ready(uid)) return;
    const ready = this.count.serve(uid);
    const k = this.count.of(uid) - 2;
    this.bornAt.set(`${uid}:${k}`, this.now);
    const p = this.h.candles.sideSpot(uid, k);
    if (p && this.shown) this.h.particles?.confetti(p.x, p.y + 0.1, p.z, 5, FLECKS);
    if (!ready) {
      if (this.shown && !this.hinted && !this.h.quiet?.()) this.h.say(`Candles ${this.count.of(uid)} of ${FEAST_CANDLES}. Serve one more order at this table.`);
      return;
    }
    if (this.hinted) return;
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => {
      if (!this.shown || !this.count.ready(uid) || this.h.quiet?.()) return;
      this.hinted = true;
      this.h.say('Three candles burn. Tap them to raise a toast.');
    }, HINT_MS);
  }

  private rest(uid: number): void {
    this.restFrom.delete(uid);
    this.count.toasted(uid);
  }

  private hit(ray: THREE.Raycaster): number | null {
    if (!this.on || !this.shown) return null;
    let best: { uid: number; d: number } | null = null;
    for (const t of this.h.candles.tables) {
      if (!this.count.ready(t.uid) || this.restFrom.has(t.uid)) continue;
      const c = this.h.candles.spot(t.uid);
      if (!c) continue;
      const d = ray.ray.distanceToPoint(this.v.set(c.x, c.y + 0.15, c.z));
      if (d <= TAP_R && (!best || d < best.d)) best = { uid: t.uid, d };
    }
    return best?.uid ?? null;
  }

  claims(ray: THREE.Raycaster): boolean {
    return this.hit(ray) !== null;
  }

  tap(ray: THREE.Raycaster): boolean {
    const uid = this.hit(ray);
    if (uid === null) return false;
    this.h.walkTo(uid, () => this.toast(uid));
    return true;
  }

  private toast(uid: number): void {
    const c = this.h.candles.spot(uid);
    if (!c || !this.count.ready(uid) || this.restFrom.has(uid)) return;
    this.restFrom.set(uid, this.now + 0.6);
    this.hinted = true;
    clearTimeout(this.hintTimer);
    this.h.raise({ x: c.x * U, y: c.z * U });
    // The mugs meet about half a second into the gesture (tableLife.ts CLINK_AT_S).
    setTimeout(() => {
      if (!this.shown) return;
      audio3d.toast(3, true);
      this.h.particles?.confetti(c.x, c.y + 0.7, c.z, 40, FLECKS);
      this.h.say('Happy Midwinter!');
    }, 600);
  }

  /** `open` = the sign: closing puts the candles out, the next evening starts fresh. */
  update(t: number, open: boolean): void {
    this.now = t;
    if (!this.on || !this.shown) return;
    if (!open) return this.reset();
    const still = reducedMotion();
    const fleck = !still && t - this.fleckAt > FLECK_S;
    if (fleck) this.fleckAt = t;
    let n = 0;
    let glow = 0;
    for (const table of this.h.candles.tables) {
      const drunk = this.restFrom.get(table.uid);
      if (drunk !== undefined && t - drunk > REST_S) this.rest(table.uid);
      const lit = this.count.of(table.uid);
      const ready = lit >= FEAST_CANDLES;
      for (let k = 0; k < lit - 1 && n < this.flames.instanceMatrix.count; k++) {
        const p = this.h.candles.sideSpot(table.uid, k);
        if (!p) continue;
        const age = t - (this.bornAt.get(`${table.uid}:${k}`) ?? -9);
        const pop = still ? 1 : age < POP_S ? Math.sin((age / POP_S) * Math.PI) * 0.9 + age / POP_S : 1;
        const breathe = still ? 1 : 1 + Math.sin(t * (ready ? 5 : 7) + k * 2 + table.uid) * (ready ? 0.22 : 0.07);
        const s = pop * breathe * (ready ? 1.2 : 1);
        this.m4.compose(this.v.set(p.x, p.y + 0.02 * s, p.z), this.q, this.s.set(0.8 * s, 1.5 * s, 0.8 * s));
        this.flames.setMatrixAt(n++, this.m4);
      }
      const c = this.h.candles.spot(table.uid);
      const halo = HALO[lit - 2];
      if (c && halo && glow < this.halos.instanceMatrix.count) {
        // The toast makes it swell once, then it settles.
        const since = drunk === undefined ? -1 : t - drunk;
        const flare = still || since < 0 || since > 1.6 ? 0 : Math.sin((since / 1.6) * Math.PI);
        const beat = still ? 1 : 1 + Math.sin(t * 2.4 + table.uid) * 0.06;
        this.m4.compose(this.v.set(c.x, c.y + 0.22, c.z), this.facing, this.s.setScalar(halo.r * beat * (1 + flare * 0.7)));
        this.halos.setMatrixAt(glow, this.m4);
        this.halos.setColorAt(glow++, this.tint.set(hex('orange')).multiplyScalar(halo.k * beat * (1 + flare)));
      }
      if (c && ready && fleck) {
        this.h.particles?.confetti(c.x, c.y + SIDE_FLAME_Y + 0.12, c.z, 3, FLECKS);
      }
    }
    this.flames.count = n;
    this.flames.instanceMatrix.needsUpdate = true;
    this.halos.count = glow;
    this.halos.instanceMatrix.needsUpdate = true;
    if (this.halos.instanceColor) this.halos.instanceColor.needsUpdate = true;
  }
}
