// MINE 10 Dec: the mine's small effects in THREE instanced layers (3 draw calls at most, nothing made per hit): rock CHIPS and falling
// ROCKS (lit cubes with instance colours, gravity and a bounce), DUST puffs (soft grey balls that swell and fade by shrinking) and GLOW
// sparks (additive: ore twinkles in the rank colour, the sparkle burst of a rare node, the ladder's welcome). Plus the slow DUST MOTES
// that drift in the lantern light round the avatar and the DRIZZLE of grit over a cracking cave-in tile. Replaces the old per-chip
// meshes (a new material per chip). Draws only: positions are world units, nothing here reads or changes the run.
import * as THREE from 'three';
import { starGeometry } from '../fx/starGlint.ts';

interface P {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  /** Gravity (units/s^2; 0 = floats), bounce (0..1 kept on the floor), drag per second (0 = none). */
  grav: number;
  bounce: number;
  drag: number;
  /** Seconds before it shows (a rock that falls after a beat). */
  delay: number;
  spin: number;
  /** 'shrink' = full size then shrinks out; 'swell' = grows then shrinks (dust, twinkle). */
  curve: 'shrink' | 'swell';
  color: THREE.Color;
}

const SOLID_CAP = 180;
const GLOW_CAP = 120;
const DUST_CAP = 60;
const MOTES = 16;
/** The floor's top (the cave floor tiles sit a little low). */
const FLOOR_Y = -0.02;

class Layer {
  readonly mesh: THREE.InstancedMesh;
  readonly list: P[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  /** 17 Dec: set = every piece faces the camera (flat sparkle stars), spinning only round the view axis. */
  face: THREE.Quaternion | null = null;
  private readonly spinQ = new THREE.Quaternion();

  constructor(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    readonly cap: number,
  ) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < cap; i++) this.mesh.setColorAt(i, new THREE.Color(1, 1, 1));
  }

  add(p: P): void {
    if (this.list.length >= this.cap) this.list.shift();
    this.list.push(p);
  }

  step(dt: number): void {
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]!;
      p.age += dt;
      if (p.age >= p.life + p.delay) {
        this.list.splice(i, 1);
        continue;
      }
    }
    for (const p of this.list) {
      if (p.age < p.delay) continue;
      p.vy -= p.grav * dt;
      if (p.drag > 0) {
        const k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vz *= k;
        if (p.grav === 0) p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.grav > 0 && p.y < FLOOR_Y + p.size * 0.5) {
        p.y = FLOOR_Y + p.size * 0.5;
        p.vy = Math.abs(p.vy) * p.bounce;
        p.vx *= 0.5;
        p.vz *= 0.5;
        p.spin *= 0.5;
      }
      const k = (p.age - p.delay) / p.life;
      const sc = p.curve === 'swell' ? Math.sin(Math.min(1, k) * Math.PI) : k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3);
      this.v.set(p.x, p.y, p.z);
      if (this.face) {
        this.spinQ.setFromAxisAngle(VIEW_AXIS, p.spin * p.age * 0.3);
        this.q.copy(this.face).multiply(this.spinQ);
      } else {
        this.e.set(p.spin * p.age, p.spin * p.age * 0.7, 0);
        this.q.setFromEuler(this.e);
      }
      this.s.setScalar(Math.max(0.001, p.size * sc));
      this.m.compose(this.v, this.q, this.s);
      this.mesh.setMatrixAt(n, this.m);
      this.mesh.setColorAt(n, p.color);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  clear(): void {
    this.list.length = 0;
    this.mesh.count = 0;
  }
}

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const VIEW_AXIS = new THREE.Vector3(0, 0, 1);

export class MineFx3d {
  readonly group = new THREE.Group();
  private readonly solid: Layer;
  private readonly glow: Layer;
  private readonly dust: Layer;
  private readonly motes: THREE.InstancedMesh;
  private readonly moteAt: { x: number; y: number; z: number; ph: number }[] = [];
  private readonly mm = new THREE.Matrix4();
  private readonly dustColor = new THREE.Color('#6b5d5a');
  private reduced = false;

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    this.solid = new Layer(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), SOLID_CAP);
    this.glow = new Layer(starGeometry(1.5, 0.3), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), GLOW_CAP);
    this.dust = new Layer(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.24, depthWrite: false }), DUST_CAP);
    this.motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.018, 0), new THREE.MeshBasicMaterial({ color: '#c28569', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), MOTES);
    this.motes.frustumCulled = false;
    this.motes.count = 0;
    this.group.add(this.solid.mesh, this.glow.mesh, this.dust.mesh, this.motes);
  }

  /** 17 Dec: the camera's rotation, so the glow sparks are stars facing the player (every frame). */
  setView(q: THREE.Quaternion): void {
    if (!this.glow.face) this.glow.face = new THREE.Quaternion();
    this.glow.face.copy(q);
  }

  setReduced(on: boolean): void {
    this.reduced = on;
  }

  private n(count: number): number {
    return this.reduced ? Math.ceil(count / 2) : count;
  }

  /** A pickaxe hit: chips fly away from the avatar (angle `away`, rad on the ground), a little grit. */
  chips(x: number, y: number, z: number, away: number, colors: string[], count: number): void {
    for (let i = 0; i < this.n(count); i++) {
      const a = away + rnd(-1.1, 1.1);
      const sp = rnd(1.2, 2.4);
      this.solid.add({ x, y, z, vx: Math.sin(a) * sp, vy: rnd(1.6, 3.2), vz: Math.cos(a) * sp, age: 0, life: rnd(0.5, 0.8), size: rnd(0.05, 0.1), grav: 9, bounce: 0.35, drag: 0.6, delay: 0, spin: rnd(-12, 12), curve: 'shrink', color: new THREE.Color(colors[i % colors.length]!) });
    }
    this.puff(x, y - 0.15, z, 1, 0.16);
  }

  /** A node breaks: chunks burst out (bigger than chips), a ring of dust at its foot. */
  burst(x: number, z: number, h: number, colors: string[], count: number): void {
    for (let i = 0; i < this.n(count); i++) {
      const a = (i / count) * Math.PI * 2 + rnd(-0.3, 0.3);
      const sp = rnd(1.0, 2.2);
      this.solid.add({ x: x + Math.sin(a) * 0.15, y: rnd(0.1, h), z: z + Math.cos(a) * 0.15, vx: Math.sin(a) * sp, vy: rnd(2.0, 3.6), vz: Math.cos(a) * sp, age: 0, life: rnd(0.7, 1.0), size: rnd(0.08, 0.16), grav: 10, bounce: 0.3, drag: 0.8, delay: 0, spin: rnd(-9, 9), curve: 'shrink', color: new THREE.Color(colors[i % colors.length]!) });
    }
    this.puff(x, 0.08, z, 6, 0.22);
  }

  /** Dust balls round a point (n of them, base size). */
  puff(x: number, y: number, z: number, count: number, size: number): void {
    for (let i = 0; i < this.n(count); i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 2 + rnd(-0.4, 0.4);
      const sp = count > 1 ? rnd(0.5, 0.9) : rnd(0.1, 0.3);
      this.dust.add({ x, y, z, vx: Math.sin(a) * sp, vy: rnd(0.15, 0.45), vz: Math.cos(a) * sp, age: 0, life: rnd(0.45, 0.7), size: size * rnd(0.8, 1.3), grav: 0, bounce: 0, drag: 2.2, delay: 0, spin: 0, curve: 'swell', color: this.dustColor });
    }
  }

  /** Glow sparks bursting out and up (a rare node seen or broken, the ladder found). */
  sparkle(x: number, y: number, z: number, color: string, count: number, spread = 1): void {
    const c = new THREE.Color(color);
    for (let i = 0; i < this.n(count); i++) {
      const a = rnd(0, Math.PI * 2);
      const sp = rnd(0.4, 1.4) * spread;
      this.glow.add({ x, y, z, vx: Math.sin(a) * sp, vy: rnd(0.8, 2.2) * spread, vz: Math.cos(a) * sp, age: 0, life: rnd(0.5, 0.9), size: rnd(0.035, 0.07), grav: 2.5, bounce: 0, drag: 1.4, delay: 0, spin: rnd(4, 10), curve: 'swell', color: c });
    }
  }

  /** One twinkle on an ore node (it swells and fades in place). */
  twinkle(x: number, y: number, z: number, color: string, size: number): void {
    this.glow.add({ x, y, z, vx: 0, vy: 0.08, vz: 0, age: 0, life: 0.45, size, grav: 0, bounce: 0, drag: 0, delay: 0, spin: 6, curve: 'swell', color: new THREE.Color(color) });
  }

  /** Grit trickling down over a cracking cave-in tile (called every frame with dt; rate = specks per second). */
  drizzle(x: number, z: number, dt: number, rate: number): void {
    let k = rate * dt * (this.reduced ? 0.5 : 1);
    while (k > 0) {
      if (k < 1 && Math.random() > k) break;
      k -= 1;
      this.solid.add({ x: x + rnd(-0.4, 0.4), y: rnd(2.0, 2.6), z: z + rnd(-0.4, 0.4), vx: 0, vy: rnd(-0.5, 0), vz: 0, age: 0, life: 0.9, size: rnd(0.025, 0.05), grav: 7, bounce: 0.1, drag: 0, delay: 0, spin: rnd(-6, 6), curve: 'shrink', color: this.dustColor });
    }
  }

  /** A cave-in comes down: rocks drop from above onto the tile, then dust bursts at its foot. */
  rockfall(x: number, z: number, colors: string[]): void {
    for (let i = 0; i < this.n(7); i++) {
      this.solid.add({ x: x + rnd(-0.35, 0.35), y: rnd(2.2, 3.2), z: z + rnd(-0.35, 0.35), vx: rnd(-0.3, 0.3), vy: rnd(-2, -0.5), vz: rnd(-0.3, 0.3), age: 0, life: 1.1, size: rnd(0.12, 0.22), grav: 14, bounce: 0.25, drag: 0.3, delay: i * 0.03, spin: rnd(-6, 6), curve: 'shrink', color: new THREE.Color(colors[i % colors.length]!) });
    }
    for (let i = 0; i < this.n(7); i++) {
      const a = (i / 7) * Math.PI * 2;
      this.dust.add({ x, y: 0.12, z, vx: Math.sin(a) * rnd(0.8, 1.3), vy: rnd(0.2, 0.5), vz: Math.cos(a) * rnd(0.8, 1.3), age: 0, life: 0.8, size: rnd(0.25, 0.4), grav: 0, bounce: 0, drag: 2, delay: 0.38, spin: 0, curve: 'swell', color: this.dustColor });
    }
  }

  /** Per frame: every layer moves; the motes drift round the avatar (none with reduced motion). */
  update(dt: number, t: number, avatar: { x: number; z: number }): void {
    this.solid.step(dt);
    this.glow.step(dt);
    this.dust.step(dt);
    if (this.reduced) {
      this.motes.count = 0;
      return;
    }
    while (this.moteAt.length < MOTES) this.moteAt.push({ x: avatar.x + rnd(-2.5, 2.5), y: rnd(0.3, 1.8), z: avatar.z + rnd(-2.5, 2.5), ph: rnd(0, 6) });
    this.moteAt.forEach((p, i) => {
      p.x += Math.sin(t * 0.3 + p.ph) * 0.05 * dt;
      p.y += Math.sin(t * 0.5 + p.ph * 2) * 0.04 * dt + 0.02 * dt;
      p.z += Math.cos(t * 0.35 + p.ph) * 0.05 * dt;
      // Out of the lantern's reach (or too high): a new speck near the avatar.
      if (Math.hypot(p.x - avatar.x, p.z - avatar.z) > 3 || p.y > 2.1) {
        p.x = avatar.x + rnd(-2.5, 2.5);
        p.z = avatar.z + rnd(-2.5, 2.5);
        p.y = rnd(0.2, 0.8);
      }
      const pulse = 0.6 + 0.4 * Math.sin(t * 1.3 + p.ph);
      this.mm.makeScale(pulse, pulse, pulse).setPosition(p.x, p.y, p.z);
      this.motes.setMatrixAt(i, this.mm);
    });
    this.motes.count = MOTES;
    this.motes.instanceMatrix.needsUpdate = true;
  }

  /** A new depth or the end of the visit: nothing left over. */
  clear(): void {
    this.solid.clear();
    this.glow.clear();
    this.dust.clear();
    this.moteAt.length = 0;
  }

  calls(): number {
    return [this.solid.mesh, this.glow.mesh, this.dust.mesh, this.motes].filter((m) => m.count > 0).length;
  }
}
