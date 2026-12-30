// THE COCKER (owner 28 Dec: "wauw die hond is ook goed"): the skinned spaniel from Meshy, made light in Blender (2400 triangles, 20 bones,
// clips idle, walk, run, sit_down, sit). Fetched once, when a dog is first on screen; every dog shares its geometry, material and textures
// (never dispose those), so Rig.dispose only lets go of its own bones. The clips do the body; the nose, the paws of a dig and the wag of a
// pat are small turns on top of them. Look only.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export type CockerFile = Pick<GLTF, 'scene' | 'animations'>;
type ClipName = 'idle' | 'walk' | 'run' | 'sit_down' | 'sit';

/** Ground speed (units a second at scale 1) at which the planted paws of a clip stand still on the floor: measured from its paw paths. */
const STRIDE = { walk: 0.36, run: 1.55 };
/** The dog's own speed (units a second at scale 1) from which it runs, and under which a running dog walks again: no flicker between. */
const RUN_FROM = 0.75;
const WALK_FROM = 0.58;
const MOVES_FROM = 0.06;
const FADE_S = 0.16;
/** The clip takes 2.3 s to sit down: a dog beside a player who only stops for a moment is quicker. */
const SIT_PACE = 1.7;

export type Gait = 'idle' | 'walk' | 'run';
/** Which clip carries this speed (units a second at scale 1) and how fast it plays, so the paws do not slide. */
export function gaitOf(speed: number, was: Gait): { gait: Gait; pace: number } {
  if (speed < MOVES_FROM) return { gait: 'idle', pace: 1 };
  const gait = speed > (was === 'run' ? WALK_FROM : RUN_FROM) ? 'run' : 'walk';
  return { gait, pace: Math.min(2.4, Math.max(0.45, speed / STRIDE[gait])) };
}

/** A little of its own colour back in the orange dusk of the tavern (its eyes and cream paws stay readable); in daylight it hardly shows. */
function trueColour(m: THREE.MeshStandardMaterial): void {
  m.emissiveMap = m.map;
  m.emissive.setScalar(0.12);
}

let file: Promise<CockerFile> | null = null;
/** The file, once for the page. Fails when there is no net: the caller keeps the dog it has, and the next dog asks again. */
export function loadCocker(): Promise<CockerFile> {
  file ??= (async () => {
    // After the first pictures: the dog never stands in the way of the start.
    await new Promise<void>((r) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => r(), { timeout: 3000 }) : setTimeout(r, 600)));
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/pet-cocker.glb?url')]);
    const src = await new GLTFLoader().loadAsync(url);
    src.scene.traverse((o) => { if (o instanceof THREE.SkinnedMesh) trueColour(o.material as THREE.MeshStandardMaterial); });
    return src;
  })();
  file.catch(() => { file = null; });
  return file;
}

export interface CockerPose {
  sit: boolean;
  /** Over the ground, units a second in the world. */
  speed: number;
  mode: 'none' | 'sniff' | 'dig';
  /** A pat: the tail goes fast; eager = it sees somebody it likes. */
  glad: boolean;
  eager: boolean;
}

/** The bones that get a small turn on top of the clips. */
const BENT = ['chest', 'head', 'frontUprL', 'frontUprR', 'tail1', 'tail2'] as const;

export class CockerRig {
  readonly root: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips: Record<ClipName, THREE.AnimationAction>;
  private readonly bones: { bone: THREE.Object3D; clip: THREE.Quaternion }[];
  /** The same bones by name. */
  private readonly bent: Record<(typeof BENT)[number], THREE.Object3D>;
  private now: THREE.AnimationAction | null = null;
  private gait: Gait = 'idle';
  /** 0..1: how far the nose is down, the paws dig and the tail wags (they ease in and out). */
  private nose = 0;
  private paws = 0;
  private wag = 0;

  constructor(src: CockerFile, private readonly scale: number) {
    this.root = clone(src.scene);
    this.root.scale.multiplyScalar(scale);
    this.root.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      o.castShadow = false; // ONE SHADOW (owner 30 Dec): the soft pool of dogBody3d.ts is it, the same on a phone and on a PC
      o.computeBoundingSphere();
      o.boundingSphere!.radius *= 1.4; // a leap, a turned head
    });
    this.mixer = new THREE.AnimationMixer(this.root);
    const clip = (n: ClipName): THREE.AnimationAction => {
      const c = THREE.AnimationClip.findByName(src.animations, n);
      if (!c) throw new Error(`the cocker has no clip ${n}`);
      return this.mixer.clipAction(c);
    };
    this.clips = { idle: clip('idle'), walk: clip('walk'), run: clip('run'), sit_down: clip('sit_down'), sit: clip('sit') };
    this.clips.sit_down.setLoop(THREE.LoopOnce, 1).clampWhenFinished = true;
    this.clips.sit_down.timeScale = SIT_PACE;
    this.bones = BENT.map((n) => {
      const bone = this.root.getObjectByName(n);
      if (!bone) throw new Error(`the cocker has no bone ${n}`);
      return { bone, clip: bone.quaternion.clone() };
    });
    this.bent = Object.fromEntries(BENT.map((n, i) => [n, this.bones[i]!.bone])) as typeof this.bent;
  }

  private play(n: ClipName, fade: number): void {
    const next = this.clips[n];
    if (next === this.now) return;
    next.reset().play();
    if (this.now && fade > 0) next.crossFadeFrom(this.now, fade, false);
    else this.now?.stop();
    this.now = next;
  }

  /** `still` = reduced motion: a standing or sitting dog without any movement. */
  pose(p: CockerPose, dt: number, t: number, still: boolean): void {
    const { sit_down, sit } = this.clips;
    if (still) {
      const want = this.clips[p.sit ? 'sit' : 'idle'];
      if (this.now !== want) this.mixer.stopAllAction();
      this.play(p.sit ? 'sit' : 'idle', 0);
      this.gait = 'idle';
    } else if (p.sit) {
      this.gait = 'idle';
      if (!this.now) this.play('sit', 0); // it was sitting before you came
      else if (this.now === sit_down) {
        if (sit_down.time >= sit_down.getClip().duration - 0.3) this.play('sit', 0.3 / SIT_PACE);
      } else if (this.now !== sit) this.play('sit_down', FADE_S);
    } else {
      const { gait, pace } = gaitOf(p.mode === 'none' ? p.speed / this.scale : 0, this.gait);
      this.gait = gait;
      this.play(gait, this.now === sit || this.now === sit_down ? FADE_S * 1.6 : FADE_S);
      this.clips[gait].timeScale = pace;
    }
    // The mixer writes a bone only when its clip moved it: give every bent bone back what the clip said last.
    for (const b of this.bones) b.bone.quaternion.copy(b.clip);
    this.mixer.update(still ? 0 : dt);
    for (const b of this.bones) b.clip.copy(b.bone.quaternion);
    const ease = (v: number, to: number, s: number): number => (still ? to : v + Math.max(-dt / s, Math.min(dt / s, to - v)));
    this.nose = ease(this.nose, p.mode === 'none' ? 0 : 1, 0.25);
    this.paws = ease(this.paws, p.mode === 'dig' ? 1 : 0, 0.15);
    this.wag = ease(this.wag, still ? 0 : p.glad ? 1 : p.eager || p.mode !== 'none' ? 0.6 : 0, 0.2);
    const { chest, head, frontUprL: left, frontUprR: right, tail1, tail2 } = this.bent;
    if (this.nose > 0) {
      const sniff = still ? 0 : Math.sin(t * 13) * 0.08 * (1 - this.paws);
      chest.rotateX(0.42 * this.nose);
      head.rotateX((0.55 + sniff) * this.nose);
      // The legs stay upright under the lowered chest; one paw after the other scrapes the earth.
      const scrape = still ? 0 : Math.sin(t * 22) * 0.6 * this.paws;
      left.rotateX(-0.42 * this.nose - scrape);
      right.rotateX(-0.42 * this.nose + scrape);
    }
    if (this.wag > 0) {
      const w = Math.sin(t * (p.glad ? 17 : 11)) * 0.38 * this.wag;
      tail1.rotateY(w);
      tail2.rotateY(w);
    }
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.root.removeFromParent();
    this.root.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
  }
}
