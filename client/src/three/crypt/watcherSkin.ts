// THE STONE WATCHER (28 Dec; rules: shared/src/dungeon/bossPhases.ts run.watcher). His body comes from a file of 425 KB that is fetched only on a
// trip that has him, from the moment you go in (crypt3d.ts), so it lies ready long before his floor. Made by art-src/blender/build_stone_watcher.py
// (Meshy's body and bones, our own cloak, basket and movements) and pack_stone_watcher.mjs. If the file cannot be fetched, the Bone King stands in.
// Four parts: the body (its picture), the shoulder rags, the basket and the cloak (plain colours). Rags and basket fall in phase 2, the cloak in phase 3:
// they hang under the names of the king's armour, so boss3d.ts hides and drops them as it does his.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { HIT, type MobBuilder } from '../mobs/mobKit.ts';
import { armorJoint } from './crypt3Look.ts';
import { cryptSkins } from './cryptSkins.ts';

/** The file's size to ours: with the crypt's own 1.15 on top his arm sweeps just past two cells, the edge of the red cone (64 px). */
const SCALE = 2.15;
const FPS = 30;
/** Per blow (frames of its clip): the top of the wind-up, the moment it counts, held until here, back on his feet. */
const BLOWS = {
  slam: { top: 36, hit: 40, hold: 56, end: 84 },
  sweep: { top: 28, hit: 34.5, hold: 50, end: 74 },
} as const;
type BlowName = keyof typeof BLOWS;
/** After the hit he stays in the blow this long (s); then he gets up, or stays bent while he is stuck. */
const FOLLOW_S = 0.5;
/** Getting up runs this much faster than the clip, so he stands before his next wind-up. */
const RISE = 2;
/** The feet of the walk clip go 1.45 cells a second at this size; the rule walks him at 1.69 (54 px). */
const WALK_RATE = 1.17;
/** One pose flows into the next in this long (s). */
const FADE_S = 0.14;
const DEATH_FRAMES = 54;
/** When his chest hits the floor (s after the last blow): the crypt's thud and dust. */
export const WATCHER_THUD_S = 37 / FPS;
/** The colours of his picture lie a little lower: the mobs carry a light of their own (mobGlow.ts). */
const TONE = 0.85;

export function watcherSkin({ scene, animations }: Pick<GLTF, 'scene' | 'animations'>): MobBuilder {
  const clips = new Map(animations.map((a) => [a.name, a.name === 'hit' ? THREE.AnimationUtils.makeClipAdditive(a.clone()) : a]));
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const n = o.geometry.getAttribute('position').count;
    if (!o.geometry.hasAttribute('color')) o.geometry.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 3).fill(255), 3, true));
    o.geometry.setAttribute('aLid', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  });
  return (kit) => {
    const model = clone(scene);
    const part = (name: string): THREE.SkinnedMesh => model.getObjectByName(name) as THREE.SkinnedMesh;
    const body = part('body');
    const stone = body.material as THREE.MeshStandardMaterial;
    const { lit, jelly } = kit.mats;
    lit.map = stone.map;
    lit.normalMap = stone.normalMap;
    lit.normalScale.copy(stone.normalScale);
    lit.roughness = 0.9;
    lit.color.setScalar(TONE);
    // The cloth has no picture: it wears the kit's second lit material, made solid.
    jelly.transparent = false;
    jelly.opacity = 1;
    jelly.roughness = 0.9;
    jelly.side = THREE.DoubleSide;
    jelly.color.setScalar(TONE);
    for (const [mesh, piece, lies] of [[body, null, 'y'], [part('rags'), 'pauldron_l', 'y'], [part('basket'), 'pauldron_r', 'z'], [part('cloak'), 'breastplate', 'z']] as const) {
      mesh.material = piece ? jelly : lit;
      mesh.userData.layer = piece ? 'jelly' : 'lit';
      mesh.frustumCulled = false;
      if (!piece) continue;
      const joint = new THREE.Group();
      joint.name = armorJoint(piece);
      joint.userData.lies = lies; // the basket and the cloak come to lie on their backs
      mesh.parent!.add(joint);
      joint.add(mesh);
    }
    model.scale.setScalar(SCALE);
    kit.pose.add(model);
    kit.root.userData.rimScale = 1 / SCALE;

    const mixer = new THREE.AnimationMixer(model);
    const action = (name: string): THREE.AnimationAction => {
      const a = mixer.clipAction(clips.get(name)!);
      a.paused = true;
      return a;
    };
    const acts = { idle: action('idle'), walk: action('walk'), slam: action('slam'), sweep: action('sweep'), death: action('death') };
    const jolt = action('hit');
    const joltS = jolt.getClip().duration;
    type Pose = keyof typeof acts;
    let now: Pose = 'idle';
    /** What the pose before was, and how much of it is still there. */
    let was: Pose = 'idle';
    let rest = 0;
    let last = 0;
    let stride = 0;
    let hurtAt = -9;
    let hurt = 0;
    let blow: BlowName = 'slam';
    /** The frame he gets up from (0 = he stands). */
    let rising = 0;
    const play = (name: Pose, time: number): void => {
      if (name !== now) {
        rest = name === was ? 1 - rest : 1; // turned back halfway: from where he is
        was = now;
        now = name;
      }
      acts[name].time = time;
    };
    return {
      height: 1.95, radius: 0.85, tell: 'red', strikeS: FOLLOW_S, deathS: DEATH_FRAMES / FPS / 0.84, flinch: true,
      animate(p) {
        const dt = THREE.MathUtils.clamp(p.t - last, 0, 0.1);
        if (p.t < last) hurtAt = -9; // the clock started over
        last = p.t;
        rest = Math.max(0, rest - dt / FADE_S);
        if (p.hurt > hurt + 0.2) hurtAt = p.t;
        hurt = p.hurt;
        const frame = (name: BlowName, f: number): void => play(name, f / FPS);
        if (p.death > 0) play('death', Math.min(1, p.death / 0.84) * (DEATH_FRAMES / FPS));
        else if (p.windup > 0 || p.strike > 0) {
          if (p.act === 'slam' || p.act === 'sweep') blow = p.act;
          const b = BLOWS[blow];
          rising = 0;
          if (p.strike >= HIT) {
            const k = (p.strike - HIT) / (1 - HIT);
            frame(blow, b.hit + (b.hold - b.hit) * k);
            rising = b.hold;
          } else if (p.strike > 0) frame(blow, b.top + (b.hit - b.top) * (p.strike / HIT) ** 1.6);
          else frame(blow, b.top * p.windup);
        } else if (p.dazed > 0) {
          // Stuck: bent over his fists, breathing hard. This is your turn.
          rising = BLOWS[blow].hold;
          frame(blow, rising + 1.5 * Math.sin(p.t * 5));
        } else if (rising > 0) {
          rising += dt * FPS * RISE;
          frame(blow, rising);
          if (rising >= BLOWS[blow].end) rising = 0;
        } else if (p.move > 0.04) {
          stride = (stride + dt * WALK_RATE * p.move) % acts.walk.getClip().duration;
          play('walk', stride);
        } else play('idle', p.t % acts.idle.getClip().duration);

        for (const [name, a] of Object.entries(acts)) {
          const w = name === now ? 1 - rest : name === was ? rest : 0;
          if (w > 0) a.play().setEffectiveWeight(w);
          else a.stop();
          a.paused = true;
        }
        // The jolt comes on top of whatever he does; in the middle of a blow it only shakes him, so the warning stays readable.
        const j = (p.t - hurtAt) / joltS;
        if (j >= 0 && j < 1 && p.death === 0) {
          jolt.play().setEffectiveWeight(p.windup > 0 || p.strike > 0 ? 0.45 : 1);
          jolt.time = j * joltS;
          jolt.paused = true;
        } else jolt.stop();
        mixer.update(0);
      },
    };
  };
}

let loading: Promise<void> | null = null;
/** Fetches him once; a failure is forgotten, so the next trip tries again. Never throws. */
export function loadWatcher(): Promise<void> {
  loading ??= (async () => {
    try {
      const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/stone-watcher.glb?url')]);
      cryptSkins.stone_watcher = watcherSkin(await new GLTFLoader().loadAsync(url));
    } catch (error) {
      loading = null;
      console.warn('The Stone Watcher is not here, the Bone King stands in', error);
    }
  })();
  return loading;
}
