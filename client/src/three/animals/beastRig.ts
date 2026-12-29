// THE NEW ANIMALS (29 Dec, owner: "stop piling up models, put them in the game"): cat, donkey, wolfhound, giant toad, otter, badger. The bodies come
// from Meshy, made light by art-src/blender/pack_animals.py (2000 to 2400 triangles, one picture, no clips); EVERY movement here is our own.
// Two things make them walk like animals and not like toys: a foot on the floor stays on its spot while the body goes over it (the step follows the
// ground speed, two-bone legs reach for the foot), and the body, neck, tail and ears trail behind it. Front = +z, feet on y 0. Look only, no rules.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export type BeastFile = Pick<GLTF, 'scene'>;
export type BeastKind = 'cat' | 'donkey' | 'wolfhound' | 'giant-toad' | 'otter' | 'badger';

interface Build {
  url: () => Promise<{ default: string }>;
  /** How far a foot swings to each side of its rest, slow and fast, and how high it lifts (shares of the leg). */
  reach: readonly [slow: number, fast: number];
  lift: number;
  /** From this ground speed (leg lengths a second) the legs go in crossed pairs: a trot. */
  trot: number;
  /** hop = all four feet together (the toad). */
  gait: 'walk' | 'hop';
  /** The middle joint of the fore leg bends to the front (the donkey's knee) or to the back (an elbow). */
  foreKnee: 1 | -1;
  /** Sitting, the hips are this much lower; lying down, the belly (shares of the leg): just onto the floor, not into it. */
  seat: number;
  down: number;
  /** The tail as the file has it hangs (0) or stands up (radians it must fold back to lie flat). */
  tailUp: number;
}
const BUILD: Readonly<Record<BeastKind, Build>> = {
  cat: { url: () => import('../../assets/models/cat.glb?url'), reach: [0.3, 0.46], lift: 0.24, trot: 5, gait: 'walk', foreKnee: -1, seat: 0.52, down: 0.5, tailUp: 1.5 },
  donkey: { url: () => import('../../assets/models/donkey.glb?url'), reach: [0.26, 0.4], lift: 0.16, trot: 3.4, gait: 'walk', foreKnee: 1, seat: 0.2, down: 0.4, tailUp: 0 },
  wolfhound: { url: () => import('../../assets/models/wolfhound.glb?url'), reach: [0.28, 0.44], lift: 0.2, trot: 2.4, gait: 'walk', foreKnee: -1, seat: 0.3, down: 0.55, tailUp: 0 },
  'giant-toad': { url: () => import('../../assets/models/giant-toad.glb?url'), reach: [0.5, 0.9], lift: 0.5, trot: 9, gait: 'hop', foreKnee: -1, seat: 0, down: 0.08, tailUp: 0 },
  otter: { url: () => import('../../assets/models/otter.glb?url'), reach: [0.3, 0.5], lift: 0.24, trot: 3.6, gait: 'walk', foreKnee: -1, seat: 0.3, down: 0.5, tailUp: 0 },
  badger: { url: () => import('../../assets/models/badger.glb?url'), reach: [0.28, 0.45], lift: 0.2, trot: 3.6, gait: 'walk', foreKnee: -1, seat: 0.34, down: 0.5, tailUp: 0 },
};
export const BEAST_KINDS = Object.keys(BUILD) as readonly BeastKind[];

const files = new Map<BeastKind, Promise<BeastFile>>();
/** The file, once for the page; every animal of the kind shares its shape and picture (never dispose those). No net = the next one asks again. */
export function loadBeast(kind: BeastKind): Promise<BeastFile> {
  let f = files.get(kind);
  if (!f) {
    f = (async () => {
      const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), BUILD[kind].url()]);
      return new GLTFLoader().loadAsync(url);
    })();
    files.set(kind, f);
    f.catch(() => files.delete(kind));
  }
  return f;
}

/** What the animal does now; everything may be left out (= it stands). Shares run 0..1, angles are radians. */
export interface BeastPose {
  /** Over the ground (units a second in the world). */
  speed?: number;
  /** The head's turn (+ = to its left) and its nod (+ = down). */
  look?: number;
  nod?: number;
  /** On its haunches / flat on the floor, legs folded, head down / low on bent legs (a stalk, the start of a leap). */
  sit?: number;
  lie?: number;
  crouch?: number;
  /** Fore feet far out, chest down, rump up. */
  stretch?: number;
  /** The right fore paw reaches out. */
  paw?: number;
  /** The rump swings to its left (before a pounce). */
  wiggle?: number;
  /** The tail: how hard it wags. */
  wag?: number;
  /** Off the floor (units before its own scale), legs hanging. */
  air?: number;
  /** The whole body leans back (-) or forward (+), or falls on its side. */
  tip?: number;
  roll?: number;
}

const LEGS = ['HL', 'FL', 'HR', 'FR'] as const;
type LegName = (typeof LEGS)[number];
/** When each foot starts its step: a walk (one after the other) and a trot (crossed pairs). */
const STEP_WALK: Record<LegName, number> = { HL: 0, FL: 0.25, HR: 0.5, FR: 0.75 };
const STEP_TROT: Record<LegName, number> = { HL: 0, FL: 0.5, HR: 0.5, FR: 1 };
/** The share of a step the foot stands on the floor. */
const STANDS = { walk: 0.64, trot: 0.5, hop: 0.5 } as const;

interface Joint {
  bone: THREE.Object3D;
  /** The joint above it (-1 = the frame), its rest in there, and in the animal's own space. */
  up: number;
  p0: THREE.Vector3;
  q0: THREE.Quaternion;
  restP: THREE.Vector3;
  restQ: THREE.Quaternion;
  /** Where it is now, in the animal's own space. */
  p: THREE.Vector3;
  q: THREE.Quaternion;
}
interface Leg {
  name: LegName;
  fore: boolean;
  /** Joint numbers: hip or shoulder, middle, ankle, toes (-1 = none). */
  a: number;
  b: number;
  c: number;
  d: number;
}

const X = new THREE.Vector3(1, 0, 0);
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;

export class BeastRig {
  readonly root: THREE.Object3D;
  /** The leg's length (units before the animal's own scale): hip to floor. */
  readonly leg: number;
  private readonly how: Build;
  private readonly joints: Joint[] = [];
  private readonly at = new Map<string, number>();
  private readonly legs: Leg[];
  private readonly tail: string[];
  private readonly baseP = new THREE.Vector3();
  private readonly baseQ = new THREE.Quaternion();
  private readonly baseS: number;
  private phase = 0;
  /** 0 = standing, 1 = under way (eased). */
  private go = 0;
  private trot = 0;
  // Scratch, so a frame makes no garbage.
  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = Array.from({ length: 8 }, () => new THREE.Vector3());

  constructor(src: BeastFile, readonly kind: BeastKind, private readonly size = 1) {
    this.how = BUILD[kind];
    this.root = new THREE.Group();
    this.root.name = `beast:${kind}`;
    const model = clone(src.scene);
    this.root.add(model);
    this.root.updateMatrixWorld(true);
    let frame: THREE.Object3D | null = null;
    const visit = (bone: THREE.Object3D, up: number): void => {
      const i = this.joints.length;
      const p = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
      const q = bone.getWorldQuaternion(new THREE.Quaternion());
      this.joints.push({ bone, up, p0: bone.position.clone(), q0: bone.quaternion.clone(), restP: p, restQ: q, p: p.clone(), q: q.clone() });
      this.at.set(bone.name, i);
      for (const o of bone.children) if ((o as THREE.Bone).isBone) visit(o, i);
    };
    model.traverse((o) => {
      if ((o as THREE.Bone).isBone && !(o.parent as THREE.Bone).isBone) {
        frame = o.parent;
        visit(o, -1);
      }
    });
    if (!frame) throw new Error(`${kind} has no bones`);
    const s = new THREE.Vector3();
    (frame as THREE.Object3D).matrixWorld.decompose(this.baseP, this.baseQ, s);
    this.baseS = s.x;
    const n = (name: string): number => this.at.get(name) ?? -1;
    this.legs = LEGS.map((name) => ({ name, fore: name[0] === 'F', a: n(`${name}1`), b: n(`${name}2`), c: n(`${name}3`), d: n(`${name}4`) }));
    for (const l of this.legs) if (l.a < 0 || l.b < 0 || l.c < 0) throw new Error(`${kind} misses a joint of leg ${l.name}`);
    this.leg = this.joints[this.legs[0]!.a]!.restP.y;
    this.tail = [1, 2, 3, 4, 5, 6].map((i) => `tail${i}`).filter((b) => this.at.has(b));
    model.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.computeBoundingSphere();
      o.boundingSphere!.radius *= 1.35; // a leap, a turned head
      const m = o.material as THREE.MeshStandardMaterial;
      // A little of its own colour back in the dusk of the tavern, as the cocker has.
      m.emissiveMap = m.map;
      m.emissive.setScalar(m.map ? 0.12 : 0);
    });
    this.root.scale.setScalar(size);
  }

  /** Turns a joint round the animal's own axes (x = nod down, y = to its left, z = roll), whatever way the bone itself lies. */
  private turn(name: string, x: number, y = 0, z = 0): void {
    const j = this.joints[this.at.get(name) ?? -1];
    if (!j) return;
    const up = j.up < 0 ? this.baseQ : this.joints[j.up]!.restQ;
    const back = this.q1.copy(up).invert();
    j.bone.quaternion.copy(back).multiply(this.q2.setFromEuler(this.e.set(x, y, z, 'YXZ'))).multiply(up).multiply(j.q0);
  }

  /** Every joint's place in the animal's own space, from the top down. */
  private follow(): void {
    for (const j of this.joints) {
      const up = j.up < 0 ? null : this.joints[j.up]!;
      const [p, q] = up ? [up.p, up.q] : [this.baseP, this.baseQ];
      j.p.copy(j.bone.position).multiplyScalar(this.baseS).applyQuaternion(q).add(p);
      j.q.copy(q).multiply(j.bone.quaternion);
    }
  }

  /** `still` = reduced motion: the pose without any movement of its own. */
  pose(o: BeastPose, dt: number, t: number, still = false): void {
    const { how, leg } = this;
    const { look = 0, nod = 0, lie = 0, crouch = 0, stretch = 0, paw = 0, wiggle = 0, wag = 0, air = 0, tip = 0, roll = 0 } = o;
    const sit = how.gait === 'hop' ? 0 : (o.sit ?? 0); // a toad's stand is a sit already
    const speed = still ? 0 : (o.speed ?? 0) / this.size;
    const moves = speed > 0.04 ? 1 : 0;
    this.go = still ? 0 : clamp(this.go + (moves ? dt : -dt) * 6, 0, 1);
    const go = smoothstep(this.go, 0, 1) * (1 - Math.max(sit, lie));
    const pace = speed / leg;
    if (moves) this.trot += (smoothstep(pace, how.trot * 0.85, how.trot * 1.15) - this.trot) * Math.min(1, dt * 8);
    const { trot } = this;
    const hops = how.gait === 'hop';
    const stands = hops ? STANDS.hop : lerp(STANDS.walk, STANDS.trot, trot);
    const reach = leg * lerp(how.reach[0], how.reach[1], clamp(pace / (how.trot * 1.6), 0, 1));
    // The foot on the floor goes back exactly as fast as the body goes on: it never slides.
    this.phase = (this.phase + (dt * speed * stands) / (2 * reach)) % 1;
    const { phase } = this;
    const beat = still ? 0 : t;

    // ---- the body
    for (const j of this.joints) j.bone.quaternion.copy(j.q0);
    const breath = still ? 0 : Math.sin(beat * (lie > 0.5 ? 1.5 : 2.1)) * 0.012 * leg;
    let up = breath - Math.cos(phase * TAU * 2) * leg * lerp(0.02, 0.05, trot) * go;
    let lean = tip;
    if (hops) {
      const s = phase < stands ? 0 : (phase - stands) / (1 - stands);
      const push = phase < stands ? Math.sin((phase / stands) * Math.PI) : 0;
      up = breath + (Math.sin(s * Math.PI) * 0.55 - push * 0.14) * leg * go;
      lean += (s > 0 ? Math.cos(s * Math.PI) * -0.3 : 0) * go;
    }
    const low = leg * (how.seat * sit + how.down * lie + 0.3 * crouch + 0.12 * stretch);
    lean += -0.62 * sit + 0.42 * stretch;
    const body = this.joints[this.at.get('body')!]!;
    // The body tips round its hips.
    const hip = this.joints[this.at.get('hips')!]!.restP;
    const [turnQ, off] = [this.q2.setFromEuler(this.e.set(lean, 0, roll, 'YXZ')), this.v[0]!];
    off.copy(body.restP).sub(hip).applyQuaternion(turnQ).add(hip).sub(body.restP);
    off.y += up - low + air;
    off.applyQuaternion(this.q1.copy(this.baseQ).invert()).divideScalar(this.baseS);
    body.bone.position.copy(body.p0).add(off);
    this.turn('body', lean, 0, roll);
    const sway = Math.sin(phase * TAU) * go * (hops ? 0 : 1);
    this.turn('hips', 0, sway * 0.05 + wiggle, sway * 0.05);
    this.turn('chest', 0, -sway * 0.08, -sway * 0.04);

    // ---- head and ears: level whatever the body does, a small dip on every step, now and then a flick of an ear
    const dip = hops ? 0 : Math.sin(phase * TAU * 2 + 0.7) * lerp(0.05, 0.03, trot) * go;
    const level = -lean * 0.85;
    const drowsy = lie * 0.45;
    const neck = this.at.has('neck') ? 0.45 : 0;
    this.turn('neck', (level + nod + drowsy) * neck, look * neck);
    this.turn('head', (level + nod + drowsy) * (1 - neck) + dip, look * (1 - neck), look * -0.12);
    const flick = (k: number): number => (still ? 0 : Math.max(0, Math.sin(beat * 0.9 + k * 2.4)) ** 24 * Math.sin(beat * 30));
    const bounce = Math.cos(phase * TAU * 2) * go;
    this.turn('earL', bounce * 0.1, 0, flick(0) * 0.35 - lie * 0.1);
    this.turn('earR', bounce * 0.1, 0, flick(1.3) * -0.35 + lie * 0.1);
    this.turn('basketL', bounce * 0.04, 0, sway * 0.05);
    this.turn('basketR', bounce * 0.04, 0, sway * 0.05);

    // ---- the tail trails behind: each piece a little later than the one before
    const flat = how.tailUp * Math.max(lie, sit * 0.9);
    const curl = how.tailUp > 0 ? Math.max(lie, sit * 0.8) : lie * 0.4;
    this.tail.forEach((b, i) => {
      const calm = still ? 0 : Math.sin(beat * 1.7 - i * 0.75) * 0.13;
      const quick = still ? 0 : Math.sin(beat * 13 - i * 0.6) * 0.34 * wag;
      const each = 1 / this.tail.length;
      this.turn(b, i === 0 ? -flat * 0.75 - lean * 0.7 : -flat * 0.25 * each, calm * (1 - wag) + quick + sway * 0.1 + curl * (i === 0 ? 0.35 : 2.1 * each), 0);
    });
    this.follow();

    // ---- the legs reach for their feet
    for (const l of this.legs) {
      const start = hops ? (l.fore ? 0.06 : 0) : lerp(STEP_WALK[l.name], STEP_TROT[l.name], trot);
      const u = (phase + start) % 1;
      const s = u < stands ? 0 : (u - stands) / (1 - stands);
      const raise = Math.sin(s * Math.PI);
      const foot = this.v[1]!.set(0, raise * how.lift * leg * go, (s === 0 ? reach * (1 - (2 * u) / stands) : -Math.cos(s * Math.PI) * reach) * go);
      let fold = raise * (l.fore ? 0.95 : 0.5) * go;
      let toes = raise * 0.7 * go;
      const own = l.fore ? 1 : 0;
      foot.z += leg * (own * (-0.2 * sit + 0.12 * lie + 0.62 * stretch) + (1 - own) * (0.42 * sit + 0.34 * lie));
      fold -= (1 - own) * 1.25 * Math.max(sit, lie);
      foot.y += air * 0.8;
      if (air > 0) {
        const hang = Math.min(1, air / (leg * 0.4));
        fold += hang * (l.fore ? -0.2 : 0.5);
        toes += hang * 0.6;
        foot.z += leg * hang * (l.fore ? 0.25 : -0.45);
      }
      if (l.name === 'FR' && paw > 0) {
        foot.y += leg * 0.5 * paw;
        foot.z += leg * 0.42 * paw;
        toes -= 0.3 * paw;
      }
      if (roll !== 0) foot.applyAxisAngle(this.v[7]!.set(0, 0, 1), roll);
      this.step(l, foot, fold, toes, roll);
    }
  }

  /** Two-bone reach: the foot goes `foot` away from its rest, the ankle folds, the middle joint bends its own way. */
  private step(l: Leg, foot: THREE.Vector3, fold: number, toes: number, roll: number): void {
    const [a, b, c] = [this.joints[l.a]!, this.joints[l.b]!, this.joints[l.c]!];
    const d = l.d < 0 ? null : this.joints[l.d]!;
    const [, , to, dir, side, ab, bc, z] = this.v as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    // Where the ankle must be: above the toes, folded.
    to.copy(c.restP);
    if (d) to.sub(d.restP).applyAxisAngle(X, fold).add(d.restP);
    if (roll !== 0) {
      // Fallen over: the leg goes with the body.
      const h = this.joints[this.at.get('hips')!]!;
      to.sub(h.restP).applyAxisAngle(z.set(0, 0, 1), roll).add(h.p);
    } else to.add(foot);
    const upper = ab.copy(b.p).sub(a.p).length();
    const lower = bc.copy(c.p).sub(b.p).length();
    dir.copy(to).sub(a.p);
    const far = clamp(dir.length(), Math.abs(upper - lower) + 1e-3, (upper + lower) * 0.998);
    dir.normalize();
    side.set(0, 0, l.fore ? this.how.foreKnee : 1);
    if (roll !== 0) side.applyAxisAngle(z.set(0, 0, 1), roll);
    side.addScaledVector(dir, -side.dot(dir)).normalize();
    const cos = clamp((upper * upper + far * far - lower * lower) / (2 * upper * far), -1, 1);
    const knee = z.copy(a.p).addScaledVector(dir, upper * cos).addScaledVector(side, upper * Math.sqrt(1 - cos * cos));
    const end = side.copy(a.p).addScaledVector(dir, far);
    // Upper bone.
    const upA = a.up < 0 ? this.baseQ : this.joints[a.up]!.q;
    const swing = this.q2.setFromUnitVectors(ab.normalize(), dir.copy(knee).sub(a.p).normalize());
    bc.applyQuaternion(swing);
    a.q.premultiply(swing);
    a.bone.quaternion.copy(this.q1.copy(upA).invert()).multiply(a.q);
    // Lower bone (what lies between carries on).
    b.q.premultiply(swing);
    b.q.premultiply(this.q2.setFromUnitVectors(bc.normalize(), dir.copy(end).sub(knee).normalize()));
    b.bone.quaternion.copy(this.q1.copy(a.q).invert()).multiply(b.q);
    // Ankle and toes keep their own way to the floor.
    c.q.copy(c.restQ).premultiply(this.q2.setFromAxisAngle(X, d ? fold : toes));
    if (roll !== 0) c.q.premultiply(this.q2.setFromAxisAngle(z.set(0, 0, 1), roll));
    c.bone.quaternion.copy(this.q1.copy(b.q).invert()).multiply(c.q);
    if (d) {
      d.q.copy(d.restQ).premultiply(this.q2.setFromAxisAngle(X, toes));
      if (roll !== 0) d.q.premultiply(this.q2.setFromAxisAngle(z.set(0, 0, 1), roll));
      d.bone.quaternion.copy(this.q1.copy(c.q).invert()).multiply(d.q);
    }
  }

  /** Lets go of its own bones; shape and picture belong to the file. */
  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
  }
}
