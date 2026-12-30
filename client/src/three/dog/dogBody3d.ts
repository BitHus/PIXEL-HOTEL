// THE DOG'S BODY: draws the one spaniel in a pose, with its shadow, the hearts of a pat and the clods of a dig: the skinned cocker (cocker3d.ts) once
// its file is in, and until then (or without a net) the small one of our own (animals/dogModel.ts through its own herd). Used by the dog at Maud's corner (dogCorner3d.ts) and by your own dog (dog3d.ts). Look only.
import * as THREE from 'three';
import { AnimalHerd } from '../animals/animalHerd.ts';
import { heartMesh } from '../cat/catModel.ts';
import { matLook } from '../kit.ts';
import { FAINT_SHADOW, faintShadow, sunCasts } from '../people/petShadow.ts';
import { CockerRig, loadCocker } from './cocker3d.ts';

/** Its size beside the doll (27 Dec: 1.1 was a dot on a phone): sitting it reaches the doll's chin, as a cocker beside a big-headed doll. */
export const DOG_SCALE = 1.5;
/** How far from the middle of its body a tap still means the dog (units), and that middle's height. */
const TAP_R = 0.6;
const TAP_Y = 0.48;
const HEART_S = 1.2;
const CLODS = 8;
/** Faster than this over the ground (units a second) = it was put somewhere else, not a step. */
const LEAP = 12;

export type DogMode = 'stand' | 'sit' | 'sniff' | 'dig';
export interface DogDraw {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** 0 = still, 1 = a full trot. */
  speed: number;
  mode: DogMode;
  /** It sees somebody it likes: a quick tail. */
  eager?: boolean;
}

export class DogBody {
  readonly group = new THREE.Group();
  private rig: CockerRig | null = null;
  private gone = false;
  /** Where it was and how fast it goes over the ground (units a second): its steps follow what it really does. */
  private was: { x: number; z: number } | null = null;
  private pace = 0;
  private readonly herd = new AnimalHerd(this.group, 1, 'own-dog', Infinity, true, true);
  private readonly shadow = faintShadow();
  private readonly clods: THREE.InstancedMesh;
  private readonly hearts: { m: THREE.Mesh; age: number; x: number; y: number }[] = [];
  private readonly o = new THREE.Object3D();
  private readonly mid = new THREE.Vector3();
  /** 0 = on its feet, 1 = sitting. */
  private sit: number;
  private gait = 0;
  private joy = 0;
  private loved = false;

  constructor(sitting = false) {
    this.sit = sitting ? 1 : 0;
    this.shadow.scale.setScalar(0.6);
    this.clods = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.06, 0.07), matLook('walnut', { rough: 1 }), CLODS);
    this.clods.frustumCulled = false;
    this.clods.visible = false;
    this.group.add(this.shadow, this.clods);
    if (typeof window !== 'undefined' && !import.meta.env?.VITEST) void this.dress();
  }

  /** The cocker takes over from our own small dog when its file is in; if that fails the small one stays. */
  private async dress(): Promise<void> {
    try {
      const src = await loadCocker();
      if (this.gone) return;
      const rig = new CockerRig(src, DOG_SCALE);
      await this.warm(rig.root);
      if (this.gone) return rig.dispose();
      this.herd.dispose();
      this.rig = rig;
      this.group.add(rig.root);
    } catch (err) {
      console.warn('[dog] the cocker did not load, the small dog stays', err);
    }
  }

  /** A pat: a heart, a wagging tail and swinging ears for a moment. */
  pat(): void {
    this.joy = 2.4;
    this.loved = false;
  }
  get happy(): boolean {
    return this.joy > 0;
  }

  /** True when the ray passes through the dog. */
  hit(ray: THREE.Ray): boolean {
    return this.group.visible && this.group.parent !== null && ray.distanceSqToPoint(this.mid) < TAP_R * TAP_R;
  }
  /** The middle of its body in the world (for a tap by screen distance). */
  get middle(): THREE.Vector3 {
    return this.mid;
  }

  draw(d: DogDraw, dt: number, t: number, still: boolean): void {
    this.mid.set(d.x, d.y + TAP_Y, d.z);
    this.joy = Math.max(0, this.joy - dt);
    const glad = this.joy > 0;
    const down = d.mode === 'sit' ? 1 : 0;
    this.sit = still ? down : this.sit + Math.max(-dt / 0.22, Math.min(dt / 0.22, down - this.sit));
    this.gait += dt * (6 + 7 * d.speed);
    const busy = d.mode === 'sniff' || d.mode === 'dig';
    const keen = busy || d.eager === true;
    const moving = d.speed > 0.06 && !busy;
    const legs = still ? 0 : d.mode === 'dig' ? Math.sin(t * 24) * 0.6 : moving ? Math.sin(this.gait) * 0.55 * Math.min(1, d.speed + 0.25) : 0;
    const nose = d.mode === 'sniff' ? 0.62 + (still ? 0 : Math.sin(t * 13) * 0.1) : d.mode === 'dig' ? 0.55 : still ? 0 : moving ? Math.sin(this.gait * 2) * 0.05 : glad ? -0.12 : Math.sin(t * 2.1) * 0.05;
    const wag = still ? 0 : Math.sin(t * (glad ? 17 : moving || keen ? 10 : 4)) * (glad ? 0.65 : moving || keen ? 0.45 : 0.22);
    const ears = still ? 0 : glad ? Math.sin(t * 12) * 0.22 : moving ? Math.sin(this.gait * 2) * 0.2 * d.speed : 0;
    const bob = still ? 0 : moving ? Math.abs(Math.sin(this.gait)) * 0.04 : glad && down === 0 ? Math.abs(Math.sin(t * 9)) * 0.05 : 0;
    const step = this.was && dt > 0 ? Math.hypot(d.x - this.was.x, d.z - this.was.z) / dt : 0;
    if (step < LEAP) this.pace += (step - this.pace) * Math.min(1, dt * 12);
    this.was = { x: d.x, z: d.z };
    if (this.rig) {
      this.rig.root.position.set(d.x, d.y + (glad && !moving && down === 0 ? bob : 0), d.z);
      this.rig.root.rotation.y = d.yaw;
      this.rig.pose({ sit: down === 1, speed: this.pace, mode: busy ? (d.mode as 'sniff' | 'dig') : 'none', glad, eager: d.eager === true }, dt, t, still);
    } else this.small(d, { bob, nose, ears, legs, wag, busy });
    const sun = sunCasts(this.group);
    this.shadow.visible = !sun || !this.rig; // warm() waits for its first draw
    this.shadow.material.opacity = sun ? 0 : FAINT_SHADOW;
    this.shadow.position.set(d.x, d.y + 0.02, d.z);
    this.dirt(d, t, still);
    this.beat(d, dt, glad);
  }

  /** Its shaders link and its pictures go up beside the game (three compileAsync), so the change of skin drops no frames. The renderer comes
   *  from the first time its shadow is drawn. */
  private async warm(root: THREE.Object3D): Promise<void> {
    const { shadow } = this;
    const [renderer, scene, cam] = await new Promise<[THREE.WebGLRenderer, THREE.Scene, THREE.Camera]>((done) => {
      shadow.onBeforeRender = (r, s, c) => {
        shadow.onBeforeRender = () => {};
        done([r as THREE.WebGLRenderer, s, c]);
      };
    });
    const maps: THREE.Texture[] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      const m = o.material as THREE.MeshStandardMaterial;
      for (const t of [m.map, m.normalMap]) if (t) maps.push(t);
    });
    for (const t of maps) {
      await new Promise((r) => setTimeout(r, 30)); // one a frame
      renderer.initTexture(t);
    }
    await renderer.compileAsync(root, cam, scene).catch(() => undefined);
  }

  private small(d: DogDraw, p: { bob: number; nose: number; ears: number; legs: number; wag: number; busy: boolean }): void {
    const seated = this.sit > 0.5;
    // It rocks back onto its haunches, then the sitting skin takes over leaning back up: no hard swap.
    const lean = p.busy ? 0.16 : seated ? -(1 - this.sit) * 0.5 : -this.sit * 0.5;
    this.herd.begin();
    this.herd.put(seated ? 'dog_sit' : 'dog', d.x, d.y + p.bob, d.z, d.yaw, { head: p.nose, flap: p.ears, step: seated ? 0 : p.legs, tail: p.wag }, DOG_SCALE, lean);
    this.herd.end();
  }

  /** The earth it throws out behind it while it digs. */
  private dirt(d: DogDraw, t: number, still: boolean): void {
    this.clods.visible = d.mode === 'dig' && !still;
    if (!this.clods.visible) return;
    const [sx, sz] = [Math.sin(d.yaw), Math.cos(d.yaw)];
    for (let i = 0; i < CLODS; i++) {
      const k = (t * 1.7 + i / CLODS) % 1;
      const side = ((i * 0.37) % 1) - 0.5;
      const far = 0.3 - k * 1.1;
      this.o.position.set(d.x + sx * far + sz * side * k, d.y + 0.05 + Math.sin(k * Math.PI) * 0.45, d.z + sz * far - sx * side * k);
      this.o.rotation.set(k * 6 + i, i, 0);
      this.o.scale.setScalar(0.6 + ((i * 0.61) % 1) * 0.8);
      this.o.updateMatrix();
      this.clods.setMatrixAt(i, this.o.matrix);
    }
    this.clods.instanceMatrix.needsUpdate = true;
  }

  private beat(d: DogDraw, dt: number, glad: boolean): void {
    // One heart per petting (28 Dec); the wagging says the rest.
    if (!glad) this.loved = false;
    if (glad && !this.loved) {
      this.loved = true;
      const m = heartMesh();
      this.group.add(m);
      this.hearts.push({ m, age: 0, x: (Math.random() - 0.5) * 0.3, y: 1.05 });
    }
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i]!;
      h.age += dt;
      h.m.position.set(d.x + h.x, d.y + h.y + h.age * 0.45, d.z);
      h.m.scale.setScalar(Math.min(1, h.age * 6) * 1.2);
      (h.m.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - (h.age / HEART_S) ** 2);
      if (h.age < HEART_S) continue;
      h.m.removeFromParent();
      h.m.geometry.dispose();
      (h.m.material as THREE.Material).dispose();
      this.hearts.splice(i, 1);
    }
  }

  dispose(): void {
    this.shadow.material.dispose();
    this.gone = true;
    this.group.removeFromParent();
    this.rig?.dispose();
    this.herd.dispose();
    this.clods.geometry.dispose();
    this.clods.dispose();
    for (const h of this.hearts.splice(0)) {
      h.m.geometry.dispose();
      (h.m.material as THREE.Material).dispose();
    }
  }
}
