// ONE POOLED PARTICLE KIT (AF2, docs/RESEARCH-DEEP-ART.md): a fixed pool of small round puffs (low-poly spheres, RUN 3D-5 #9: cubes read as dice) drawn as ONE instanced mesh (one draw call, zero
// when nothing lives), additive so a fade is a colour fade (no per-particle alpha). Used by steam (AF3), tap drips and foam (AF4) and
// dust puffs on placing (AF5). No lights, no per-frame allocation (typed arrays, scratch objects). The maths is the pure ParticlePool:
// time and rng are passed in, so it is testable without a renderer. Effects level: Full on PC, Light on phone (Settings > Effects).
import * as THREE from 'three';

export const PARTICLE_CAP = 200;
export type EffectsLevel = 'full' | 'light';
/** Light: fewer particles per burst, a slower emitter rate and a lower live cap. */
export const LEVEL_SCALE: Record<EffectsLevel, { count: number; live: number }> = { full: { count: 1, live: PARTICLE_CAP }, light: { count: 0.4, live: 80 } };

export interface Spawn {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Seconds alive. */
  life: number;
  /** Downward pull (units/s^2; negative rises). */
  gravity: number;
  /** Puff diameter at birth and at death (world units). */
  size0: number; size1: number;
  /** Colour 0..1 per channel (additive: this is the peak brightness). */
  r: number; g: number; b: number;
}

/** Fixed-size structure-of-arrays pool. spawn() refuses (false) when full or at the level's live cap; step() ages, moves and frees. */
export class ParticlePool {
  readonly cap: number;
  n = 0;
  limit: number;
  readonly pos: Float32Array;
  readonly vel: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  readonly grav: Float32Array;
  readonly size: Float32Array; // size0, size1 per particle
  readonly col: Float32Array;

  constructor(cap = PARTICLE_CAP) {
    this.cap = cap;
    this.limit = cap;
    this.pos = new Float32Array(cap * 3);
    this.vel = new Float32Array(cap * 3);
    this.age = new Float32Array(cap);
    this.life = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    this.size = new Float32Array(cap * 2);
    this.col = new Float32Array(cap * 3);
  }

  spawn(s: Spawn): boolean {
    if (this.n >= Math.min(this.cap, this.limit) || s.life <= 0) return false;
    const i = this.n++;
    this.pos[i * 3] = s.x; this.pos[i * 3 + 1] = s.y; this.pos[i * 3 + 2] = s.z;
    this.vel[i * 3] = s.vx; this.vel[i * 3 + 1] = s.vy; this.vel[i * 3 + 2] = s.vz;
    this.age[i] = 0;
    this.life[i] = s.life;
    this.grav[i] = s.gravity;
    this.size[i * 2] = s.size0; this.size[i * 2 + 1] = s.size1;
    this.col[i * 3] = s.r; this.col[i * 3 + 1] = s.g; this.col[i * 3 + 2] = s.b;
    return true;
  }

  /** Advances every particle by dt seconds; the dead are removed (the last live one takes the freed slot). */
  step(dt: number): void {
    for (let i = this.n - 1; i >= 0; i--) {
      this.age[i]! += dt;
      if (this.age[i]! >= this.life[i]!) {
        this.remove(i);
        continue;
      }
      this.vel[i * 3 + 1]! -= this.grav[i]! * dt;
      this.pos[i * 3]! += this.vel[i * 3]! * dt;
      this.pos[i * 3 + 1]! += this.vel[i * 3 + 1]! * dt;
      this.pos[i * 3 + 2]! += this.vel[i * 3 + 2]! * dt;
    }
  }

  private remove(i: number): void {
    const last = --this.n;
    if (i === last) return;
    for (const [a, w] of [[this.pos, 3], [this.vel, 3], [this.col, 3], [this.size, 2]] as const) for (let k = 0; k < w; k++) a[i * w + k] = a[last * w + k]!;
    this.age[i] = this.age[last]!;
    this.life[i] = this.life[last]!;
    this.grav[i] = this.grav[last]!;
  }

  clear(): void {
    this.n = 0;
  }
}

/** Fade envelope 0..1 over a life fraction k: a quick fade in (first 12%), then a linear fade out. */
export function envelope(k: number): number {
  if (k <= 0 || k >= 1) return 0;
  return Math.min(1, k / 0.12) * (1 - k);
}

/** A placed block settling (AF5; R16 timing): it starts `drop` units below its rest, eases up to it, overshoots once a little and rests. k = 0..1. */
export function settleOffset(k: number, drop = 0.12): number {
  if (k <= 0) return -drop;
  if (k >= 1) return 0;
  if (k < 0.45) {
    const u = 1 - k / 0.45;
    return -drop * u * u;
  }
  return Math.sin(((k - 0.45) / 0.55) * Math.PI) * drop * 0.3;
}

export interface Preset {
  /** Particles per burst (or per second for a stream). */
  count: number;
  life: [number, number];
  /** Horizontal speed and vertical speed ranges. */
  speed: [number, number];
  rise: [number, number];
  gravity: number;
  size: [number, number];
  color: [number, number, number];
  /** Random start spread (units). */
  spread: number;
}

export const PRESETS = {
  steam: { count: 3.5, life: [1.0, 1.5], speed: [0, 0.05], rise: [0.35, 0.55], gravity: -0.1, size: [0.1, 0.2], color: [0.62, 0.6, 0.56], spread: 0.1 },
  /** A few small faint wisps off a served dish: they stay low, in front of the guest's chest, never over the face. */
  wisp: { count: 3, life: [0.6, 0.95], speed: [0, 0.02], rise: [0.16, 0.26], gravity: 0, size: [0.022, 0.05], color: [0.3, 0.29, 0.27], spread: 0.07 },
  dust: { count: 6, life: [0.35, 0.55], speed: [0.35, 0.8], rise: [0.15, 0.45], gravity: 1.2, size: [0.12, 0.04], color: [0.6, 0.5, 0.36], spread: 0.25 },
  drip: { count: 14, life: [0.25, 0.4], speed: [0, 0.03], rise: [-0.9, -0.5], gravity: 0, size: [0.05, 0.04], color: [0.95, 0.62, 0.1], spread: 0.02 },
  foam: { count: 5, life: [0.4, 0.7], speed: [0.05, 0.2], rise: [0.15, 0.35], gravity: 0, size: [0.07, 0.12], color: [0.8, 0.75, 0.6], spread: 0.06 },
} satisfies Record<string, Preset>;
export type PresetName = keyof typeof PRESETS;

const between = (r: [number, number], u: number): number => r[0] + (r[1] - r[0]) * u;

/** Whole particles for `n` at a level: at least one while n > 0. */
export function scaledCount(n: number, level: EffectsLevel): number {
  return n <= 0 ? 0 : Math.max(1, Math.round(n * LEVEL_SCALE[level].count));
}

/** CONFETTI (house party): scraps of dyed cloth and straw, picked per piece (28 Dec: the paper colours were a children's party). */
export const CONFETTI_COLORS: [number, number, number][] = [
  [0.86, 0.7, 0.36], [0.56, 0.2, 0.2], [0.4, 0.5, 0.3], [0.3, 0.38, 0.5], [0.78, 0.5, 0.22], [0.86, 0.8, 0.66],
];
export const CONFETTI_CAP = 120;
/** Paper squares: a short life, slow fall (low gravity), a little sideways drift; the flutter is drawn from the age. */
export const CONFETTI_LIFE: [number, number] = [1.1, 1.8];

/** True when the device asks for reduced motion (confetti then spawns nothing). */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export class Particles3d {
  readonly pool = new ParticlePool();
  /** Confetti: its own small pool + ONE instanced mesh of flat squares (opaque, so the colours stay paper-bright). */
  readonly confettiPool = new ParticlePool(CONFETTI_CAP);
  readonly confettiMesh: THREE.InstancedMesh;
  readonly mesh: THREE.InstancedMesh;
  private level: EffectsLevel = 'full';
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private readonly eul = new THREE.Euler();

  constructor(parent: THREE.Object3D, private readonly rng: () => number = Math.random) {
    const mat = new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), mat, PARTICLE_CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.c.setRGB(0, 0, 0));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.name = 'particles3d';
    this.mesh.visible = false;
    this.mesh.count = 0;
    parent.add(this.mesh);
    const cmat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, toneMapped: false });
    this.confettiMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), cmat, CONFETTI_CAP);
    this.confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.confettiMesh.setColorAt(0, this.c.setRGB(1, 1, 1));
    this.confettiMesh.frustumCulled = false;
    this.confettiMesh.renderOrder = 9;
    this.confettiMesh.name = 'confetti3d';
    this.confettiMesh.visible = false;
    this.confettiMesh.count = 0;
    parent.add(this.confettiMesh);
  }

  /** A burst of `n` paper squares at a world point (0 under reduced motion; fewer on the Light level). Mixed colours unless `colors` is given. */
  confetti(x: number, y: number, z: number, n = 14, colors: [number, number, number][] = CONFETTI_COLORS): number {
    if (reducedMotion()) return 0;
    this.confettiPool.limit = Math.min(CONFETTI_CAP, LEVEL_SCALE[this.level].live);
    const count = scaledCount(n, this.level);
    const r = this.rng;
    let made = 0;
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const sp = 0.2 + r() * 0.6;
      const col = colors[Math.floor(r() * colors.length) % colors.length]!;
      const s = 0.07 + r() * 0.05;
      const ok = this.confettiPool.spawn({
        x: x + (r() - 0.5) * 0.3, y, z: z + (r() - 0.5) * 0.3,
        vx: Math.cos(a) * sp, vy: 0.5 + r() * 0.8, vz: Math.sin(a) * sp,
        life: between(CONFETTI_LIFE, r()), gravity: 1.4, size0: s, size1: s,
        r: col[0], g: col[1], b: col[2],
      });
      if (ok) made++;
    }
    return made;
  }

  private updateConfetti(dt: number): void {
    const pool = this.confettiPool;
    pool.step(Math.min(dt, 0.1));
    this.confettiMesh.visible = pool.n > 0;
    this.confettiMesh.count = pool.n;
    if (pool.n === 0) return;
    const e = this.eul;
    for (let i = 0; i < pool.n; i++) {
      const age = pool.age[i]!;
      const k = age / pool.life[i]!;
      // Flutter: a tumble plus a sway; the square shrinks over the last 25% of its life.
      e.set(age * (7 + i % 5), age * 3 + i, age * (5 + i % 3));
      this.q.setFromEuler(e);
      this.v.set(pool.pos[i * 3]! + Math.sin(age * 6 + i) * 0.04, pool.pos[i * 3 + 1]!, pool.pos[i * 3 + 2]! + Math.cos(age * 5 + i) * 0.04);
      this.s.setScalar(pool.size[i * 2]! * (k > 0.75 ? (1 - k) / 0.25 : 1));
      this.m.compose(this.v, this.q, this.s);
      this.confettiMesh.setMatrixAt(i, this.m);
      this.confettiMesh.setColorAt(i, this.c.setRGB(pool.col[i * 3]!, pool.col[i * 3 + 1]!, pool.col[i * 3 + 2]!));
    }
    this.q.identity();
    this.confettiMesh.instanceMatrix.needsUpdate = true;
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
  }

  /** CP3 (dispose the rest): frees the instanced mesh's geometry, material and instance buffers and takes it out of the scene. */
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.confettiMesh.removeFromParent();
    this.confettiMesh.geometry.dispose();
    (this.confettiMesh.material as THREE.Material).dispose();
    this.confettiMesh.dispose();
  }

  setLevel(level: EffectsLevel): void {
    this.level = level;
    this.pool.limit = LEVEL_SCALE[level].live;
  }

  get effects(): EffectsLevel {
    return this.level;
  }

  /** A burst of a preset at a world point; `n` particles (default the preset's count), scaled by the level. */
  burst(name: PresetName, x: number, y: number, z: number, n?: number, tint?: [number, number, number]): void {
    const p: Preset = PRESETS[name];
    const count = scaledCount(n ?? p.count, this.level);
    for (let i = 0; i < count; i++) this.one(p, x, y, z, tint);
  }

  /** One particle of a preset (an emitter calls this itself at its own, level-scaled rate). */
  one(p: Preset, x: number, y: number, z: number, tint?: [number, number, number]): boolean {
    const r = this.rng;
    const a = r() * Math.PI * 2;
    const sp = between(p.speed, r());
    const col = tint ?? p.color;
    const size0 = between(p.size, r());
    return this.pool.spawn({
      x: x + (r() - 0.5) * 2 * p.spread, y, z: z + (r() - 0.5) * 2 * p.spread,
      vx: Math.cos(a) * sp, vy: between(p.rise, r()), vz: Math.sin(a) * sp,
      life: between(p.life, r()), gravity: p.gravity,
      size0, size1: size0 * (p.size[1] / p.size[0]),
      r: col[0], g: col[1], b: col[2],
    });
  }

  /** Every frame: steps the pool and writes the live particles (one draw; hidden when none live). */
  update(dt: number): void {
    this.updateConfetti(dt);
    const pool = this.pool;
    pool.step(Math.min(dt, 0.1));
    this.mesh.visible = pool.n > 0;
    this.mesh.count = pool.n;
    if (pool.n === 0) return;
    for (let i = 0; i < pool.n; i++) {
      const k = pool.age[i]! / pool.life[i]!;
      const e = envelope(k);
      const size = pool.size[i * 2]! + (pool.size[i * 2 + 1]! - pool.size[i * 2]!) * k;
      this.v.set(pool.pos[i * 3]!, pool.pos[i * 3 + 1]!, pool.pos[i * 3 + 2]!);
      this.s.setScalar(size);
      this.m.compose(this.v, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
      this.mesh.setColorAt(i, this.c.setRGB(pool.col[i * 3]! * e, pool.col[i * 3 + 1]! * e, pool.col[i * 3 + 2]! * e));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------- The Effects setting (device pref; Full on PC, Light on phone) ----------
const KEY = 'ph3d:effects';

/** The default level: Light on a touch phone or when the device asks for reduced motion, else Full. */
export function defaultEffects(coarse: boolean, reducedMotion: boolean): EffectsLevel {
  return coarse || reducedMotion ? 'light' : 'full';
}

export function parseEffects(text: string | null, fallback: EffectsLevel): EffectsLevel {
  return text === 'full' || text === 'light' ? text : fallback;
}

export function readEffects(): EffectsLevel {
  const mq = (q: string): boolean => typeof matchMedia === 'function' && matchMedia(q).matches;
  const fallback = defaultEffects(mq('(pointer: coarse)'), mq('(prefers-reduced-motion: reduce)'));
  try {
    return parseEffects(localStorage.getItem(KEY), fallback);
  } catch {
    return fallback;
  }
}

export function writeEffects(level: EffectsLevel): void {
  try {
    localStorage.setItem(KEY, level);
  } catch {
    // Not saved: the choice still holds for this visit.
  }
}
