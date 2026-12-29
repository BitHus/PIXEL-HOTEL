// THE PETS FROM A FILE (28 Dec; earned in the Book's Trophies, shared/data/trophies.json showpieces). Few players have one, so each file is
// fetched only when that pet is let out. The kiwi is made in Blender (art-src/blender/pet_kiwi.py); the fox, the star ray and the sky serpent
// come from Meshy, about 2300 triangles and one material each, and wear the colours of their sheet.
//  - Fox: walks and runs on its own clips at the speed it really goes (no sliding feet) and sits down when you stand still for a while.
//  - Star ray and sky serpent: still models. Their swim is a wave of two shapes a quarter turn apart (sin and cos), so it travels through the
//    wings or down the body without a bone or a shader of our own. Resting, now and then: the ray loops, the serpent swims a small round.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matLook } from '../kit.ts';
import type { CompanionParts } from './companionModels.ts';

type Model = Pick<GLTF, 'scene' | 'animations'>;
type Shift = (x: number, y: number, z: number) => readonly [number, number, number];

const FILES: Readonly<Record<string, { url: () => Promise<{ default: string }>; dress: (p: CompanionParts, m: Model) => void }>> = {
  pet_kiwi: { url: () => import('../../assets/models/pet-kiwi.glb?url'), dress: dressKiwi },
  pet_fox: { url: () => import('../../assets/models/pet-fox.glb?url'), dress: dressFox },
  pet_star_ray: { url: () => import('../../assets/models/pet-star-ray.glb?url'), dress: dressRay },
  pet_sky_serpent: { url: () => import('../../assets/models/pet-sky-serpent.glb?url'), dress: dressSerpent },
};
export const FILE_PET_IDS: readonly string[] = Object.keys(FILES);

/** Puts the model of the file into the pet and wakes it. */
export function dressPet(id: string, p: CompanionParts, m: Model): void {
  const own = new Set<THREE.Material>(); // of the file itself: the glowing cubes a pet gets below wear a shared one
  m.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = false; // it has its soft pool (companion3d.ts): one shadow, as the dog (30 Dec)
    o.receiveShadow = true;
    own.add(o.material as THREE.Material);
  });
  p.free = () => {
    m.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    });
    for (const x of own) {
      for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose();
      x.dispose();
    }
  };
  p.body.add(m.scene);
  FILES[id]!.dress(p, m);
  p.late = false;
}
export async function loadPet(id: string, p: CompanionParts): Promise<void> {
  const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), FILES[id]!.url()]);
  dressPet(id, p, await new GLTFLoader().loadAsync(url));
}

function clipsOf({ scene, animations }: Model): { mixer: THREE.AnimationMixer; clip: (name: string) => THREE.AnimationAction } {
  const mixer = new THREE.AnimationMixer(scene);
  return { mixer, clip: (name) => mixer.clipAction(THREE.AnimationClip.findByName(animations, name)!).play() };
}

function dressKiwi(p: CompanionParts, m: Model): void {
  const { mixer, clip } = clipsOf(m);
  const idle = clip('idle');
  const walk = clip('walk');
  p.pose = (moving, t, still) => {
    walk.setEffectiveWeight(still ? 0 : moving);
    idle.setEffectiveWeight(still ? 1 : 1 - moving);
    mixer.setTime(still ? 0 : t);
  };
}

/** Units per second at `moving` = 1 (companion3d.ts FULL_SPEED). */
const FULL_SPEED = 3;
/** How fast the fox's feet go in its own clips (units per second, measured on the planted paws). */
const FOX_WALK = 0.48;
const FOX_RUN = 2.3;
/** Standing still this long (s) it sits down. */
const FOX_SITS = 2.5;
const fade = THREE.MathUtils.smoothstep;

function dressFox(p: CompanionParts, m: Model): void {
  m.scene.traverse((o) => { o.frustumCulled = false; }); // its box is that of the unposed skin
  const { mixer, clip } = clipsOf(m);
  const [idle, walk, run, down, sit] = ['idle', 'walk', 'run', 'sit_down', 'sit'].map(clip) as [THREE.AnimationAction, THREE.AnimationAction, THREE.AnimationAction, THREE.AnimationAction, THREE.AnimationAction];
  const long = down.getClip().duration;
  let last = 0;
  let rest = 0;
  /** 0 = on its feet, 1 = sitting: it gets up in a quarter of a second when you walk on. */
  let sat = 0;
  let satAt = 0;
  p.pose = (moving, t, still) => {
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    rest = moving > 0.05 || still ? 0 : rest + dt;
    const down01 = rest - FOX_SITS;
    if (down01 > 0) satAt = down01;
    sat = THREE.MathUtils.clamp(sat + (down01 > 0 ? dt : -dt) * 4, 0, 1);
    const speed = moving * FULL_SPEED;
    const go = still ? 0 : fade(moving, 0.02, 0.12);
    const fast = fade(speed, 0.9, 1.7);
    const seated = still ? 0 : sat;
    const deep = fade(satAt, long - 0.25, long);
    idle.setEffectiveWeight((1 - go) * (1 - seated));
    walk.setEffectiveWeight(go * (1 - fast) * (1 - seated));
    run.setEffectiveWeight(go * fast * (1 - seated));
    down.setEffectiveWeight(seated * (1 - deep));
    sit.setEffectiveWeight(seated * deep);
    const on = (a: THREE.AnimationAction, rate: number): void => void (a.time = (a.time + dt * rate) % a.getClip().duration);
    on(idle, 1);
    on(walk, THREE.MathUtils.clamp(speed / FOX_WALK, 0.6, 3));
    on(run, THREE.MathUtils.clamp(speed / FOX_RUN, 0.6, 1.6));
    down.time = Math.min(satAt, long - 0.001);
    sit.time = Math.max(0, satAt - long + 0.25) % sit.getClip().duration;
    if (still) idle.time = 0;
    mixer.update(0);
  };
}

/** Gives a shape its swim: relative morph shapes, one per shift (their share is morphTargetInfluences; `at` = one point moves the whole shape). */
function swims(g: THREE.BufferGeometry, shifts: readonly Shift[], at?: THREE.Vector3): void {
  const pos = g.getAttribute('position');
  g.morphAttributes.position = shifts.map((shift) => {
    const out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) out.set(at ? shift(at.x, at.y, at.z) : shift(pos.getX(i), pos.getY(i), pos.getZ(i)), i * 3);
    return new THREE.BufferAttribute(out, 3);
  });
  g.morphTargetsRelative = true;
  g.computeBoundingSphere();
}

/** The glowing cubes of a legendary flyer, one mesh, swimming along with the body. */
function cubes(parent: THREE.Object3D, color: 'white' | 'cyan', glow: number, list: readonly (readonly [x: number, y: number, z: number, size: number])[], shifts: readonly Shift[], from?: THREE.Vector3): THREE.Mesh {
  const parts = list.map(([x, y, z, size]) => {
    const g = new RoundedBoxGeometry(size, size, size, 1, size * 0.18);
    if (from) g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, y, z).sub(from).normalize()));
    g.translate(x, y, z);
    swims(g, shifts, new THREE.Vector3(x, y, z));
    return g;
  });
  const g = mergeGeometries(parts);
  g.morphTargetsRelative = true;
  const mesh = new THREE.Mesh(g, matLook(color, { glow }));
  parent.add(mesh);
  return mesh;
}

/** Everything that swims in the model, posed by one list of shares. */
function swimmer(m: Model, shifts: readonly Shift[], add: (parent: THREE.Object3D) => THREE.Mesh): (shares: readonly number[]) => void {
  const meshes: THREE.Mesh[] = [];
  m.scene.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
  for (const o of meshes) {
    swims(o.geometry as THREE.BufferGeometry, shifts);
    o.updateMorphTargets();
  }
  meshes.push(add(m.scene));
  return (shares) => {
    for (const o of meshes) shares.forEach((v, i) => { o.morphTargetInfluences![i] = v; });
  };
}

/** Resting, a flyer does its trick now and then: 0..1 while it lasts, else 0. */
const TRICK_EVERY = 11;
const TRICK_LONG = 1.8;
function trickClock(): (moving: number, t: number) => number {
  let from = 0;
  return (moving, t) => {
    if (moving > 0.1) from = t;
    const k = ((t - from) % TRICK_EVERY) - (TRICK_EVERY - TRICK_LONG);
    return k > 0 ? fade(k / TRICK_LONG, 0, 1) : 0;
  };
}

const WING = 0.54;
const RAY: readonly Shift[] = [
  (x, _y, z) => [0, 0.17 * (Math.abs(x) / WING) ** 2 * Math.cos(z * 2.6), 0],
  (x, _y, z) => [0, 0.17 * (Math.abs(x) / WING) ** 2 * Math.sin(z * 2.6), 0],
  (_x, _y, z) => [z < -0.2 ? 0.09 * ((-z - 0.2) / 0.42) ** 2 : 0, 0, 0],
];
function dressRay(p: CompanionParts, m: Model): void {
  const pose = swimmer(m, RAY, (o) => cubes(o, 'cyan', 0.9, [[0, 0.22, -0.56, 0.135]], RAY)); // its tail light
  const trick = trickClock();
  let beat = 0;
  let last = 0;
  p.pose = (moving, t, still, turn) => {
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    beat += dt * (2.2 + 3.2 * moving);
    const loop = still ? 0 : trick(moving, t);
    const a = still ? 0 : 0.8 + 0.2 * moving;
    pose([Math.sin(beat) * a, Math.cos(beat) * a, still ? 0 : Math.sin(beat * 0.6)]);
    p.body.position.y = p.hover + (still ? 0 : Math.sin(t * 1.3) * 0.05 + Math.sin(loop * Math.PI) * 0.35);
    p.body.rotation.set(0.1 * moving - loop * Math.PI * 2, 0, still ? 0 : -turn * 0.45, 'YXZ');
  };
}

/** The serpent's body hangs down from its head: the lower, the further along (0 = head, 1 = tail). */
const along = (y: number): number => THREE.MathUtils.clamp((0.62 - y) / 0.62, 0, 1);
const SERPENT: readonly Shift[] = [
  (_x, y) => [0.16 * along(y) ** 1.6 * Math.cos(along(y) * 3.4), 0, 0],
  (_x, y) => [-0.16 * along(y) ** 1.6 * Math.sin(along(y) * 3.4), 0, 0],
];
/** The small white lights on its dark blue tail (they are on the sheet, Meshy left them out). */
const TAIL_LIGHTS: readonly (readonly [number, number, number, number])[] = [
  [-0.199, 0.128, -0.188, 0.036], [-0.176, 0.174, -0.232, 0.028], [-0.15, 0.115, -0.289, 0.034], [-0.061, 0.08, -0.296, 0.028], [-0.003, 0.093, -0.22, 0.036], [-0.024, 0.186, -0.202, 0.028],
];
/** The middle of that piece of tail: each light looks away from it. */
const TAIL = new THREE.Vector3(-0.1, 0.12, -0.2);
function dressSerpent(p: CompanionParts, m: Model): void {
  const pose = swimmer(m, SERPENT, (o) => cubes(o, 'white', 1, TAIL_LIGHTS, SERPENT, TAIL));
  const trick = trickClock();
  let beat = 0;
  let last = 0;
  p.pose = (moving, t, still, turn) => {
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    beat += dt * (2 + 4 * moving);
    const a = still ? 0 : 0.7 + 0.3 * moving;
    pose([Math.sin(beat) * a, Math.cos(beat) * a]);
    const round = (still ? 0 : trick(moving, t)) * Math.PI * 2;
    p.body.position.set(Math.sin(round) * 0.3, p.hover + (still ? 0 : Math.sin(t * 1.5) * 0.06), (Math.cos(round) - 1) * 0.3);
    p.body.rotation.set(0.12 * moving, -round + (still ? 0 : Math.sin(beat - 0.6) * 0.07), still ? 0 : -turn * 0.3, 'YXZ');
  };
}
