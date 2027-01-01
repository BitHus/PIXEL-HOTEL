// RUN 3D-3 fight feel, shared by the crypt and the mine (draw-only, no rule): the WIND-UP TELL (a red ring on the ground under an
// enemy that fills while it winds up, drawn over pillars and walls so it is never hidden, plus a red outline flash on the body), the
// enemy's visual KNOCKBACK after a hit (the rule's position stays), and the avatar's swing hook (Character.gesture 'swing' / 'chop',
// added by the artist in people/pose3d.ts; an unknown gesture is a no-op there). The wind-up length is read from the run state (the
// first windupMs seen when it starts), so each enemy's own length counts and no number is fixed here.
import * as THREE from 'three';
import { ACTION_MS } from '../people/pose3d.ts';

/** How long one swing gesture lasts (ms; a sword arc / pickaxe chop). */
export const SWING_MS = 220;
/** Hit-stop: the enemies freeze this long on a hit (s). */
export const HIT_STOP_S = 0.06;
/** Visual knockback of a hit enemy: distance (world units) and length (s). */
const KNOCK_U = 0.18;
const KNOCK_S = 0.16;
/** 1 JAN: how far (units) and how long (s) a body is thrown out and comes back: a plain blow, the combo's third, a blow on your own doll. */
export interface Knock { u: number; s: number }
export const KNOCK: Readonly<Record<'hit' | 'finisher' | 'hurt', Knock>> = {
  hit: { u: KNOCK_U, s: KNOCK_S },
  finisher: { u: 0.42, s: 0.28 },
  hurt: { u: 0.3, s: 0.26 },
};
/** The foe jumps this far (units) at the touch of the blade and hangs there through the hit-stop. */
export const STRUCK_U = 0.07;
/** A killed body is thrown this far (units) in this long (s), along the blow. */
export const FLING_U = 0.55;
const FLING_S = 0.3;
/** Your doll bends back this far (rad) from a blow. */
const LEAN_RAD = 0.34;
/** The share of a slash that is its wind-up: you already tapped, so the blade starts at the blow and lands with the number. */
export const SLASH_LEAD = 0.13;

/** Plays the swing ('swing' sword, 'chop' pickaxe) on the avatar if the pose set knows it (guarded hook). */
export function playSwing(c: { gesture: (g: never, ms?: number) => void }, g: 'swing' | 'chop'): void {
  try {
    (c.gesture as (g: string, ms?: number) => void)(g, SWING_MS);
  } catch {
    /* an older pose set: no swing */
  }
}

/** C2: the slash of combo step 1..3 (people/pose3d.ts), as long as its follow-through should be seen (ms). */
export function playSlash(c: { gesture: (g: never, ms?: number, skipMs?: number) => void }, step: number): void {
  const g = step === 3 ? 'slash3' : step === 2 ? 'slash2' : 'slash1';
  (c.gesture as (g: string, ms?: number, skipMs?: number) => void)(g, ACTION_MS[g], ACTION_MS[g] * SLASH_LEAD);
}

/** Q9: how long the roll's squash plays (s), about the rule's DODGE_ROLL_MS. */
export const ROLL_ANIM_S = 0.26;

/** Q9 roll look on a body root, k = 0..1 through the roll: low and wide in the middle, back to 1 at the ends (k >= 1 = plain). */
export function rollSquash(root: { scale: { set(x: number, y: number, z: number): unknown } }, k: number): void {
  if (k <= 0 || k >= 1) {
    root.scale.set(1, 1, 1);
    return;
  }
  const s = Math.sin(Math.PI * k);
  root.scale.set(1 + 0.2 * s, 1 - 0.38 * s, 1 + 0.2 * s);
}

/** Hull thickness of the wind-up outline (world units). */
const HULL_U = 0.035;
const hulls = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** The geometry with every vertex pushed out along its normal (cached per source geometry; scaled copy if it has no normals). */
function hullOf(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const hit = hulls.get(g);
  if (hit) return hit;
  const h = g.clone();
  const pos = h.getAttribute('position');
  const nor = h.getAttribute('normal');
  if (pos && nor) {
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, pos.getX(i) + nor.getX(i) * HULL_U, pos.getY(i) + nor.getY(i) * HULL_U, pos.getZ(i) + nor.getZ(i) * HULL_U);
    }
    pos.needsUpdate = true;
  } else h.scale(1.14, 1.14, 1.14);
  hulls.set(g, h);
  return h;
}

const ringGeo = new THREE.RingGeometry(0.46, 0.56, 28).rotateX(-Math.PI / 2);
const discGeo = new THREE.CircleGeometry(0.46, 28).rotateX(-Math.PI / 2);
const RED = 0xe43b44;

/** C1 FIGHT 2 'honest circle': the ground tell is the REAL danger zone. radiusU = the rule's miss range in world units (stand outside
 *  it when the wind-up ends and the blow misses); rootScale = the scale of the root it hangs on (taken back out, so the circle keeps its
 *  true size on a bigger elder). The circle fills from its rim inward and blinks white for HONEST_BLINK_S when the blow lands. */
export interface HonestTell {
  radiusU: number;
  rootScale?: number;
}
export const HONEST_BLINK_S = 0.09;

/** Pure: the honest circle at wind-up progress k (0..1): the red band's inner edge as a share of the radius (1 = only the rim, 0 = full). */
export function honestInner(k: number): number {
  const c = Math.min(1, Math.max(0, k));
  return 1 - c;
}

const honestGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
/** One draw call: a faint disc (the zone), a strong band from the rim inward to uInner, a bright rim line. C2: it lies on the floor UNDER
 *  the bodies (they stood drowned in red): depth-tested, pulled 0.55 toward the camera so floor slabs and low rubble never cover it. */
function honestMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uInner: { value: 1 }, uColor: { value: new THREE.Color(RED) }, uAlpha: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; vec4 c = modelViewMatrix * vec4(position, 1.0); c.z += 0.55; gl_Position = projectionMatrix * c; }',
    fragmentShader:
      'uniform float uInner; uniform vec3 uColor; uniform float uAlpha; varying vec2 vP; void main() { float r = length(vP); float rim = smoothstep(0.93, 0.95, r); float band = step(uInner, r); float a = max(rim * 0.95, max(band * 0.42, 0.13)); gl_FragColor = vec4(uColor, a * uAlpha); }',
    transparent: true,
    depthWrite: false,
  });
}

export interface WindTell {
  /** Add to the enemy's root (it moves with it). */
  readonly ground: THREE.Group;
  /** Each frame: windupMs from the run (0 = none), the clock (s), the body to outline. quiet = the wind-up was broken (a stagger): no blink. */
  update(windupMs: number, t: number, quiet?: boolean): void;
}

/** The ground ring + the outline shell of one enemy body. */
export function createWindTell(body: THREE.Object3D, size = 1, honest?: HonestTell): WindTell {
  const ground = new THREE.Group();
  ground.scale.setScalar(honest ? honest.radiusU / (honest.rootScale ?? 1) : size);
  const zoneMat = honest ? honestMaterial() : null;
  const zone = zoneMat ? new THREE.Mesh(honestGeo, zoneMat) : null;
  if (zone) {
    zone.renderOrder = 20;
    zone.position.y = 0.03 / ground.scale.x;
    zone.raycast = () => {};
    ground.add(zone);
  }
  const ringMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false });
  const fillMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.35, depthTest: false, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  const fill = new THREE.Mesh(discGeo, fillMat);
  ring.renderOrder = fill.renderOrder = 20;
  ring.position.y = fill.position.y = 0.03;
  if (!honest) ground.add(fill, ring);
  ground.visible = false;
  // The outline: an inverted hull (back faces of a slightly bigger copy) on every mesh of the body.
  const lineMat = new THREE.MeshBasicMaterial({ color: RED, side: THREE.BackSide, transparent: true, opacity: 0.9 });
  const shells: THREE.Mesh[] = [];
  const meshes: THREE.Mesh[] = [];
  body.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.push(o);
  });
  for (const m of meshes) {
    // A hull pushed out along the normals (an even line also on merged bodies, whose parts lie far from the mesh origin).
    const s = new THREE.Mesh(hullOf(m.geometry), lineMat);
    s.visible = false;
    s.raycast = () => {};
    m.add(s);
    shells.push(s);
  }
  let start = -1;
  let total = 0;
  let blinkAt = -9;
  return {
    ground,
    update(windupMs, t, quiet = false) {
      const on = windupMs > 0;
      if (on && start < 0) {
        start = t;
        total = windupMs / 1000;
      } else if (!on) {
        // The blow lands now (the wind-up ran out, it was not broken): the honest circle blinks white once.
        if (zoneMat && start >= 0 && !quiet && t - start >= total * 0.8) blinkAt = t;
        start = -1;
      }
      const blink = zoneMat !== null && t - blinkAt < HONEST_BLINK_S;
      ground.visible = on || blink;
      for (const s of shells) s.visible = on;
      if (zoneMat) {
        (zoneMat.uniforms.uColor!.value as THREE.Color).set(blink ? 0xffffff : RED);
        zoneMat.uniforms.uInner!.value = blink ? 0 : honestInner((t - start) / Math.max(0.05, total));
        zoneMat.uniforms.uAlpha!.value = blink ? 1 : 0.85 + 0.15 * Math.abs(Math.sin(t * 14));
      }
      if (!on) return;
      const k = Math.min(1, (t - start) / Math.max(0.05, total));
      fill.scale.setScalar(0.15 + k * 0.85);
      fillMat.opacity = 0.25 + k * 0.35;
      ringMat.opacity = 0.65 + 0.35 * Math.abs(Math.sin(t * 18));
      lineMat.opacity = 0.5 + 0.5 * Math.abs(Math.sin(t * 22));
    },
  };
}

/** The knockback offset (world units) of an enemy hit at `hitAt` from direction (dx, dz) (unit), at time t (s). */
export function knockOffset(hitAt: number, dx: number, dz: number, t: number, by: Knock = KNOCK.hit): { x: number; z: number } {
  const k = outAndBack(t - hitAt, by.s);
  return { x: dx * by.u * k, z: dz * by.u * k };
}

/** 0..1..0 over `len` seconds: out fast, back slower. */
function outAndBack(s: number, len: number): number {
  if (s < 0 || s > len) return 0;
  return s < len * 0.3 ? s / (len * 0.3) : 1 - (s - len * 0.3) / (len * 0.7);
}

/** Pure: how far (units) a killed body has flown `age` s after it burst: fast first, then it lies still. */
export function flungAt(age: number, reach = FLING_U): number {
  const a = Math.min(1, Math.max(0, age / FLING_S));
  return reach * (1 - (1 - a) ** 3);
}

/** Pure: the lean (rotation x and z, order YXZ) of a doll looking along `yaw`, hit at `hitAt` by a blow that runs along (dx, dz). */
export function recoilLean(yaw: number, hitAt: number, dx: number, dz: number, t: number): { x: number; z: number } {
  const a = LEAN_RAD * outAndBack(t - hitAt, KNOCK.hurt.s);
  const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const side = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  return { x: a * ahead, z: -a * side };
}

/** Pure: how much of `want` units a body at (x, z) can be thrown along (dx, dz) before it stands in a wall or a solid thing. */
export function roomBehind(open: (x: number, z: number) => boolean, x: number, z: number, dx: number, dz: number, want: number): number {
  const BODY = 0.25;
  let free = 0;
  while (free < want) {
    const next = Math.min(want, free + 0.1);
    if (!open(x + dx * (next + BODY), z + dz * (next + BODY))) break;
    free = next;
  }
  return free;
}
