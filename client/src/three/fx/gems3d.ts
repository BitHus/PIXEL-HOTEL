// 3D GEMS + PICKUP POPS (owner 2 Dec): five code-built faceted gems, one per denomination (fx/gemLook.ts: 1 blue, 5 green, 25 violet,
// 100 amber, 500 crimson, growing with value), drawn INSTANCED: one InstancedMesh per denomination (5 draw calls for any number of gems),
// shared geometry and materials made once per layer, nothing allocated per gem or per frame. A twinkle (instanced glints) and the
// COLLECT POP (instanced particles, pooled) live here too.
//
// GemField = what a scene uses: sync(list) each frame with the gems lying (or pulled) now; a gem that leaves the list hops into the avatar
// on flyCurve and pops. Draws only: positions come from the rules (dungeon run pickups / drops).
import * as THREE from 'three';
import { GEM_DENOMS, PALETTE, PALETTE_NAMES, type GemDenom, type PaletteName } from '@pixel-hotel/shared';
import { FLY_IN_S, flyCurve, followK, GEM_BASE_RADIUS, GEM_LOOKS, gemBob, gemLookOf, sparkleOf } from './gemLook.ts';

const hexOf = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;
/** Light from the top-left, a little toward the camera. */
const LIGHT = new THREE.Vector3(-0.6, 0.75, 0.35).normalize();

/** A chunky brilliant cut (8 sides like the currency icon, fx/gemIcon3d.ts: table, crown, girdle, pavilion), unit girdle radius, flat faces coloured by the ramp. */
export function gemGeometry(ramp: readonly [PaletteName, PaletteName, PaletteName]): THREE.BufferGeometry {
  const N = 8;
  const ring = (r: number, y: number, turn = 0): THREE.Vector3[] =>
    Array.from({ length: N }, (_, i) => new THREE.Vector3(Math.cos(((i + turn) / N) * Math.PI * 2) * r, y, Math.sin(((i + turn) / N) * Math.PI * 2) * r));
  const table = ring(0.55, 0.62, 0.5);
  const girdle = ring(1, 0.22);
  const top = new THREE.Vector3(0, 0.62, 0);
  const culet = new THREE.Vector3(0, -0.8, 0);
  const tris: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    tris.push([top, table[i]!, table[j]!]);
    tris.push([table[i]!, girdle[i]!, girdle[j]!], [table[i]!, girdle[j]!, table[j]!]);
    tris.push([girdle[i]!, culet, girdle[j]!]);
  }
  const dark = new THREE.Color(hexOf(ramp[0]));
  const mid = new THREE.Color(hexOf(ramp[1]));
  const light = new THREE.Color(hexOf(ramp[2]));
  const pos: number[] = [];
  const col: number[] = [];
  const centre = new THREE.Vector3(0, 0, 0);
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();
  const mid3 = new THREE.Vector3();
  for (const t of tris) {
    let [a, b, c] = t;
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    n.crossVectors(e1, e2).normalize();
    mid3.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(centre);
    // Outward faces only (three.js front face = counter-clockwise from outside).
    if (n.dot(mid3) < 0) {
      [b, c] = [c, b];
      n.negate();
    }
    const lit = n.dot(LIGHT);
    const face = n.y > 0.95 ? light : lit > 0.45 ? light : lit > -0.1 ? mid : dark;
    for (const v of [a, b, c]) {
      pos.push(v.x, v.y, v.z);
      col.push(face.r, face.g, face.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  color: THREE.Color;
}

const PARTICLE_LIFE_S = 0.38;
const PARTICLES_PER_POP = 7;

/** Instanced gems, glints and pop particles for one scene. begin() -> gem() / pop() -> end(). */
export class GemLayer {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<GemDenom, THREE.InstancedMesh>();
  private readonly counts = new Map<GemDenom, number>();
  private readonly glints: THREE.InstancedMesh;
  private glintCount = 0;
  private readonly sparks: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private readonly free: Particle[] = [];
  private readonly o = new THREE.Object3D();

  constructor(
    parent: THREE.Object3D,
    private readonly capacity = 96,
  ) {
    this.group.name = 'gems';
    for (const d of GEM_DENOMS) {
      const look = GEM_LOOKS[d];
      const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.28,
        metalness: 0.15,
        emissive: new THREE.Color(hexOf(look.ramp[1])),
        emissiveIntensity: 0.32,
      });
      const m = new THREE.InstancedMesh(gemGeometry(look.ramp), material, capacity);
      m.count = 0;
      m.frustumCulled = false;
      m.name = `gem${d}`;
      this.meshes.set(d, m);
      this.counts.set(d, 0);
      this.group.add(m);
    }
    const glintGeo = new THREE.OctahedronGeometry(1, 0);
    glintGeo.scale(0.18, 1, 0.18);
    this.glints = new THREE.InstancedMesh(glintGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }), capacity * 2);
    this.glints.count = 0;
    this.glints.frustumCulled = false;
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), capacity);
    this.sparks.count = 0;
    this.sparks.frustumCulled = false;
    // Instance colours (white base so setColorAt gives the true colour).
    this.sparks.setColorAt(0, new THREE.Color(0xffffff));
    this.group.add(this.glints, this.sparks);
    parent.add(this.group);
  }

  begin(): void {
    for (const d of GEM_DENOMS) this.counts.set(d, 0);
    this.glintCount = 0;
  }

  /** One gem worth `value` at (x, y, z) (y = its lowest point), turned by `spin`, sized by `scale` (1 = its own size). */
  gem(value: number, x: number, y: number, z: number, spin: number, scale = 1, sparkle = 0): void {
    const look = gemLookOf(value);
    const m = this.meshes.get(look.denom)!;
    const i = this.counts.get(look.denom)!;
    if (i >= this.capacity) return;
    const r = GEM_BASE_RADIUS * look.scale * scale;
    this.o.position.set(x, y + r * 0.8, z);
    this.o.rotation.set(0, spin, 0);
    this.o.scale.set(r, r * 1.05, r);
    this.o.updateMatrix();
    m.setMatrixAt(i, this.o.matrix);
    this.counts.set(look.denom, i + 1);
    if (sparkle > 0.02 && this.glintCount + 2 <= this.capacity * 2) {
      const s = r * 0.9 * sparkle;
      const gx = x - r * 0.35;
      const gy = y + r * 1.45;
      for (const rz of [0, Math.PI / 2]) {
        this.o.position.set(gx, gy, z + r * 0.3);
        this.o.rotation.set(0, 0, rz);
        this.o.scale.setScalar(s);
        this.o.updateMatrix();
        this.glints.setMatrixAt(this.glintCount++, this.o.matrix);
      }
    }
  }

  /** The collect pop: a few small bits of `color` burst out and fall (pooled; no allocation once warm). */
  pop(x: number, y: number, z: number, color: string, n = PARTICLES_PER_POP): void {
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= this.capacity) return;
      const p = this.free.pop() ?? { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0, color: new THREE.Color() };
      const a = (i / n) * Math.PI * 2 + i * 0.37;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * 1.4;
      p.vz = Math.sin(a) * 1.4;
      p.vy = 1.6 + (i % 3) * 0.5;
      p.age = 0;
      p.life = PARTICLE_LIFE_S * (0.8 + (i % 4) * 0.1);
      p.color.set(color);
      this.particles.push(p);
    }
  }

  /** Writes the counts and moves the pop bits on by dtS. */
  end(dtS: number): void {
    for (const d of GEM_DENOMS) {
      const m = this.meshes.get(d)!;
      m.count = this.counts.get(d)!;
      m.instanceMatrix.needsUpdate = true;
    }
    this.glints.count = this.glintCount;
    this.glints.instanceMatrix.needsUpdate = true;
    let k = 0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.age += dtS;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        this.free.push(p);
        continue;
      }
      p.vy -= 7 * dtS;
      p.x += p.vx * dtS;
      p.y += p.vy * dtS;
      p.z += p.vz * dtS;
      const s = 0.06 * (1 - p.age / p.life);
      this.o.position.set(p.x, p.y, p.z);
      this.o.rotation.set(p.age * 9, p.age * 7, 0);
      this.o.scale.setScalar(s);
      this.o.updateMatrix();
      this.sparks.setMatrixAt(k, this.o.matrix);
      this.sparks.setColorAt(k, p.color);
      k++;
    }
    this.sparks.count = k;
    this.sparks.instanceMatrix.needsUpdate = true;
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true;
  }

  /** Pop bits in flight (tests). */
  get popping(): number {
    return this.particles.length;
  }

  /** Gems drawn in the last frame (tests, e2e). */
  get drawn(): number {
    let n = 0;
    for (const d of GEM_DENOMS) n += this.meshes.get(d)!.count;
    return n;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const m of [...this.meshes.values(), this.glints, this.sparks]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
    this.meshes.clear();
    this.particles.length = 0;
    this.free.length = 0;
  }
}

/** One gem in a scene's list this frame: its id, its value, where it lies (world units) and the extra lift (pop arc, magnet arc). */
export interface GemSpot {
  id: string;
  value: number;
  x: number;
  z: number;
  /** Ground height (realm levels; 0 in rooms, crypt and mine). */
  y?: number;
  lift?: number;
}

interface FieldView {
  value: number;
  x: number;
  y: number;
  z: number;
  /** -1 on the ground, else 0..1 of the hop into the avatar. */
  fly: number;
  seed: number;
}

/** The gems of one scene: eases them to their rule positions, bobs and spins them, and hops them into the avatar (with a pop) when they go. */
export class GemField {
  readonly layer: GemLayer;
  private readonly views = new Map<string, FieldView>();
  private readonly seen = new Set<string>();
  private seq = 0;
  /**
   * 2.26 EUI9 hook: a gem reached the avatar (value, world point of the pop). A scene sets it to send a "+N" chip into the gem pill
   * (fx/moneyFly3d.ts moneyFly().fly(toScreen(point), value)). Unset = nothing.
   */
  onArrive: ((value: number, at: THREE.Vector3) => void) | null = null;
  private readonly arriveAt = new THREE.Vector3();

  constructor(parent: THREE.Object3D) {
    this.layer = new GemLayer(parent);
  }

  /** Per frame: the gems lying now (`spots`), the avatar's feet (world units; y = its ground height), time step and clock (s). */
  sync(spots: readonly GemSpot[], avatar: { x: number; y?: number; z: number }, dtS: number, t: number): void {
    const L = this.layer;
    L.begin();
    this.seen.clear();
    const k = followK(dtS);
    for (const s of spots) {
      this.seen.add(s.id);
      let v = this.views.get(s.id);
      if (!v) {
        v = { value: s.value, x: s.x, y: s.y ?? 0, z: s.z, fly: -1, seed: this.seq++ };
        this.views.set(s.id, v);
      }
      v.value = s.value;
      v.x += (s.x - v.x) * k;
      v.z += (s.z - v.z) * k;
      v.y = s.y ?? 0;
      const lift = s.lift ?? 0;
      L.gem(v.value, v.x, v.y + 0.05 + lift + (lift > 0 ? 0 : gemBob(t, v.seed)), v.z, t * 1.3 + v.seed, 1, sparkleOf(t, v.seed));
    }
    const ay = avatar.y ?? 0;
    for (const [id, v] of this.views) {
      if (this.seen.has(id)) continue;
      if (v.fly < 0) v.fly = 0;
      v.fly += dtS / FLY_IN_S;
      const c = flyCurve(v.fly);
      const x = v.x + (avatar.x - v.x) * c.p;
      const z = v.z + (avatar.z - v.z) * c.p;
      const y = v.y + (ay + 0.7 - v.y) * c.p + c.lift;
      if (v.fly >= 1) {
        L.pop(avatar.x, ay + 0.8, avatar.z, hexOf(gemLookOf(v.value).ramp[2]));
        this.onArrive?.(v.value, this.arriveAt.set(avatar.x, ay + 0.8, avatar.z));
        this.views.delete(id);
        continue;
      }
      L.gem(v.value, x, y, z, t * 6 + v.seed, c.scale);
    }
    L.end(dtS);
  }

  /** Forget every gem at once (a new floor, a room change): no hops, no pops. */
  clear(): void {
    this.views.clear();
    this.layer.begin();
    this.layer.end(0);
  }

  dispose(): void {
    this.views.clear();
    this.layer.dispose();
  }
}
