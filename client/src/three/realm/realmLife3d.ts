// LW1 MEADOW LIFE in the realm (3D; docs/PLAN-LIVELY-WORLDS-4DEC.md): butterflies at the flower patches and dragonflies over the reeds
// and water by day, fireflies over the reeds and banks by night, only near the avatar (realmLifePlan.ts picks them). The motion is the
// farm / woods Flyers and Fireflies (outdoors/flyerMotion.ts), but drawn INSTANCED: ONE mesh for every wing,
// ONE for every body, ONE for the fireflies = at most 2 draw calls at a time (day or night) and under 400 triangles (LIFE_BUDGET).
// Culled per column chunk with the realm's one view test; Low quality hides it; reduced motion = they hang still. Draw only.
// Behind REALM_LIFE_ENABLED (shared config/realmLife.ts) or `?life=1` / `?life=0` for one page.
import * as THREE from 'three';
import { hex, mat } from '../kit.ts';
import { lifeFlagsOf, REALM_CHUNK, type RealmGrid, realmPiecesStanding } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import { fireflyPose, flyerPose } from '../outdoors/flyerMotion.ts';
import { LIFE_MAX, LIFE_REPICK_STEP, type LifeHome, type LifeHomes, lifeHomes, type LifePlan, lifePlan, waterHomes } from './realmLifePlan.ts';

/**
 * LW1 flag: `?life=1` on, `?life=0` off, else REALM_LIFE_ENABLED (shared lifeFlagsOf). No argument = this page's value from
 * client/src/api/lifeFlags.ts (read once); a search string = that address (tests).
 */
export function realmLifeOn(search?: string): boolean {
  return search === undefined ? lifeFlags().life : lifeFlagsOf(new URLSearchParams(search).get('life')).life;
}

/** The look of each kind (wing colours, wing length / width, range around the home, height over it). */
export const LIFE_LOOK = {
  butterfly: { colours: ['butter', 'white', 'orchid', 'sky'] as const, wing: [1, 1] as const, range: 1.6, height: 0.8 },
  dragonfly: { colours: ['sky', 'cyan'] as const, wing: [1.35, 0.5] as const, range: 2.2, height: 0.55 },
} as const;

/** How high over its patch a butterfly sits; where a dragonfly's two pairs of wings are on its body (the front one first). */
const PERCH = 0.08;
const ONE_PAIR = [0] as const;
const DRAGON_PAIRS = [0.035, -0.03] as const;

const WING_GEO = (() => {
  const g = new THREE.PlaneGeometry(0.14, 0.1); // the Flyers wing
  g.rotateX(-Math.PI / 2); // it lies flat, so the flap lifts it (2 Jan: it stood upright and only spun)
  g.translate(0.07, 0, 0);
  return g;
})();
const BODY_GEO = new THREE.BoxGeometry(0.03, 0.03, 0.12);
const DOT_GEO = new THREE.IcosahedronGeometry(0.04, 0);

/** Triangles of one geometry (for the budget test). */
export const trisOf = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.attributes.position!.count) / 3;
export const LIFE_GEOS = { wing: WING_GEO, body: BODY_GEO, firefly: DOT_GEO } as const;

const tmp = { m4: new THREE.Matrix4(), wingM: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), pos: new THREE.Vector3(), sc: new THREE.Vector3() };

interface Live {
  home: LifeHome;
  kind: 'butterfly' | 'dragonfly';
  phase: number;
  colour: THREE.Color;
  box: THREE.Box3;
}

/** The chunk box a home is culled with (its column chunk, up to 3 over the home). */
function chunkBox(h: LifeHome): THREE.Box3 {
  const cx = Math.floor(h.x / REALM_CHUNK);
  const cz = Math.floor(h.z / REALM_CHUNK);
  return new THREE.Box3(new THREE.Vector3(cx * REALM_CHUNK - 3, h.y - 1, cz * REALM_CHUNK - 3), new THREE.Vector3((cx + 1) * REALM_CHUNK + 3, h.y + 3, (cz + 1) * REALM_CHUNK + 3));
}

export class RealmLife3d {
  readonly group = new THREE.Group();
  private readonly wings: THREE.InstancedMesh;
  private readonly bodies: THREE.InstancedMesh;
  private readonly dots: THREE.InstancedMesh;
  private homes: LifeHomes = { patches: [], reeds: [] };
  private grid: RealmGrid | null = null;
  private sig = '';
  private at: { x: number; z: number; night: boolean } | null = null;
  private plan: LifePlan = { butterflies: [], dragonflies: [], fireflies: [] };
  private flyers: Live[] = [];
  private flies: { home: LifeHome; phase: number; box: THREE.Box3 }[] = [];
  private shown = 0;
  private readonly on: boolean;

  constructor(parent: THREE.Object3D, on: boolean = realmLifeOn()) {
    this.on = on;
    this.group.name = 'realmLife';
    const flyMax = LIFE_MAX.butterflies + LIFE_MAX.dragonflies;
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 });
    this.wings = new THREE.InstancedMesh(WING_GEO, wingMat, (LIFE_MAX.butterflies + LIFE_MAX.dragonflies * 2) * 2);
    this.bodies = new THREE.InstancedMesh(BODY_GEO, mat('outline'), flyMax);
    this.dots = new THREE.InstancedMesh(DOT_GEO, mat('butter', 3), LIFE_MAX.fireflies);
    for (const m of [this.wings, this.bodies, this.dots]) {
      m.castShadow = false; // tiny: no shadow pass
      m.receiveShadow = false;
      m.frustumCulled = false; // culled per home chunk in update()
      m.count = 0;
      m.visible = false;
      this.group.add(m);
    }
    this.wings.setColorAt(0, new THREE.Color(1, 1, 1)); // makes instanceColor
    this.group.visible = on;
    parent.add(this.group);
  }

  /** The land (re-reads its pieces only when they changed). Null = leave the realm. */
  set(g: RealmGrid | null): void {
    this.grid = g;
    if (!this.on) return;
    const list = g ? realmPiecesStanding(g) : [];
    const sig = `${g?.seed ?? ''}|${list.length}|${list.map((p) => `${p.kind[0]}${p.x},${p.z}`).join(';')}`;
    if (sig === this.sig) return;
    this.sig = sig;
    this.homes = lifeHomes(list);
    this.at = null; // pick again
  }

  /**
   * Once a frame: re-pick the flyers when the avatar moved LIFE_REPICK_STEP columns or day / night flipped, then move them.
   * `needs` = the realm's view test (realmCull); `still` = reduced motion (they hang in place, wings open).
   */
  update(t: number, feet: { x: number; z: number }, night: boolean, needs: ((box: THREE.Box3, casts: boolean) => boolean) | null, still: boolean): void {
    const low = activeQuality()?.tier === 'low';
    this.group.visible = this.on && !!this.grid && !low;
    if (!this.group.visible || !this.grid) return;
    const a = this.at;
    if (!a || a.night !== night || Math.max(Math.abs(a.x - feet.x), Math.abs(a.z - feet.z)) >= LIFE_REPICK_STEP) this.repick(feet, night);
    const tt = still ? 0 : t;
    const { m4, wingM, q, e, pos, sc } = tmp;
    let w = 0;
    let b = 0;
    for (const f of this.flyers) {
      if (needs && !needs(f.box, false)) continue;
      const look = LIFE_LOOK[f.kind];
      const p = flyerPose(tt, f.phase, { x: f.home.x, y: f.home.y + look.height, z: f.home.z }, look.range, f.kind, f.home.y + PERCH);
      e.set(0, p.yaw, 0);
      m4.compose(pos.set(p.x, p.y, p.z), q.setFromEuler(e), sc.set(1, 1, 1));
      this.bodies.setMatrixAt(b++, m4);
      // One pair for a butterfly, a front and a back pair for a dragonfly.
      for (const pair of f.kind === 'dragonfly' ? DRAGON_PAIRS : ONE_PAIR) {
        const flap = still ? 0.5 : pair < 0 ? p.hind : p.flap;
        for (const side of [0, 1]) {
          // The second wing is turned PI after its flap (Euler XYZ), so the same angle lifts both tips.
          e.set(0, side ? Math.PI : 0, flap);
          wingM.compose(pos.set(0, 0.015, pair), q.setFromEuler(e), sc.set(look.wing[0], 1, look.wing[1]));
          this.wings.setMatrixAt(w, wingM.premultiply(m4));
          this.wings.setColorAt(w, f.colour);
          w++;
        }
      }
    }
    let d = 0;
    for (const f of this.flies) {
      if (needs && !needs(f.box, false)) continue;
      const p = fireflyPose(tt, f.phase);
      m4.makeScale(p.glow, p.glow, p.glow).setPosition(f.home.x + p.dx, f.home.y + p.dy, f.home.z + p.dz);
      this.dots.setMatrixAt(d++, m4);
    }
    this.finish(this.wings, w);
    this.finish(this.bodies, b);
    this.finish(this.dots, d);
    this.shown = b + d;
  }

  private finish(m: THREE.InstancedMesh, n: number): void {
    m.count = n;
    m.visible = n > 0;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  private repick(feet: { x: number; z: number }, night: boolean): void {
    const g = this.grid!;
    this.at = { x: feet.x, z: feet.z, night };
    const wet = waterHomes(g, Math.floor(feet.x), Math.floor(feet.z));
    this.plan = lifePlan(this.homes, wet, feet.x, feet.z, night);
    const live = (h: LifeHome, kind: Live['kind'], i: number): Live => {
      const cs = LIFE_LOOK[kind].colours;
      return { home: h, kind, phase: h.k * 6.283 + i * 1.9, colour: new THREE.Color(hex(cs[Math.floor(h.k * cs.length) % cs.length]!)), box: chunkBox(h) };
    };
    this.flyers = [...this.plan.butterflies.map((h, i) => live(h, 'butterfly', i)), ...this.plan.dragonflies.map((h, i) => live(h, 'dragonfly', i))];
    this.flies = this.plan.fireflies.map((h, i) => ({ home: h, phase: h.k * 6.283 + i * 2.1, box: chunkBox(h) }));
  }

  /** e2e / perf: the flag, the plan's counts, the instances drawn now and the instanced meshes drawn (= draw calls). */
  stats(): { on: boolean; butterflies: number; dragonflies: number; fireflies: number; shown: number; calls: number } {
    return {
      on: this.on && this.group.visible,
      butterflies: this.plan.butterflies.length,
      dragonflies: this.plan.dragonflies.length,
      fireflies: this.plan.fireflies.length,
      shown: this.shown,
      calls: this.group.visible ? [this.wings, this.bodies, this.dots].filter((m) => m.visible).length : 0,
    };
  }
}
