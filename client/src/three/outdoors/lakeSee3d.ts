// F3 (22 Dec) NOTHING STANDS IN FRONT OF THE CATCH: while a line is out (or a catch is held up) the park's scenery between the camera and
// the picture (angler, line, bobber) opens in a soft window: ring trees, lamps, hedges, bushes, reeds and the lantern. The
// pieces are big merged or instanced meshes, so nothing can fade as a whole; their materials get a few shader lines that leave out the
// points in front of the picture (a thin dotted rim, no sorting trouble with the water, no extra draw call). The choppable trees fade themselves
// (game/lakePlay3d.ts fadeTree). The camera is orthographic: "in front" = nearer along its view axis. Look only.
import * as THREE from 'three';
import { ISO_PITCH } from '../core/isoCamera.ts';
import { crownHides } from '../game/fishShot.ts';

const u = {
  /** The angler's middle and the bobber (world), and how open the window is (0 closed .. 1). */
  uSeeA: { value: new THREE.Vector3() },
  uSeeB: { value: new THREE.Vector3() },
  uSeeK: { value: 0 },
  /** Only what stands higher than this over the angler's middle opens (world units): everything for a catch, the crowns for a walk. */
  uSeeUp: { value: -99 },
  /** Lamp posts that go as a whole: their place on the ground (x, z) and how far gone (y, 0..1). */
  uSeePost: { value: [new THREE.Vector3(), new THREE.Vector3()] },
};
/** The window's half width round the angler and round the line, and how much nearer to the camera a thing must be (world units). */
export const SEE_BODY = 1.05;
export const SEE_LINE = 0.55;
export const SEE_DEPTH = 0.45;
const OPEN_MS = 260;
/** How far round a lamp post everything of it lies. */
const POST_R = 0.36;
/** How near in the picture a post may come to the angler, the fish in the hand or the line. */
const POST_NEAR = 0.6;

/** The next openness: eases to `on` in OPEN_MS (at once with reduced motion). */
export function seeStep(k: number, on: boolean, dtMs: number, cut: boolean): number {
  if (cut) return on ? 1 : 0;
  const d = dtMs / OPEN_MS;
  return on ? Math.min(1, k + d) : Math.max(0, k - d);
}

let open = false;

/**
 * Per frame: the picture to keep free (null = close the window). `walk` (24 Dec: the doll vanished behind a tree by the pond) = no line out,
 * just the player walking about: only what rises over the doll's middle opens, so a hedge or a bench beside you stays whole.
 */
export function setLakeSee(see: { a: THREE.Vector3; b: THREE.Vector3 | null; walk?: boolean } | null, dtMs: number, cut: boolean): void {
  if (see) {
    u.uSeeA.value.copy(see.a);
    u.uSeeA.value.y += 0.95;
    u.uSeeB.value.copy(see.b ?? u.uSeeA.value);
  }
  if (see) u.uSeeUp.value = see.walk ? 0 : -99;
  open = see !== null && !see.walk;
  u.uSeeK.value = seeStep(u.uSeeK.value, see !== null, dtMs, cut);
}

/** The points a small free-standing thing must not hide now (the pier board fades as a whole: pierBoard3d.ts); empty = no picture. */
export function seePoints(): THREE.Vector3[] {
  if (!open) return [];
  const a = u.uSeeA.value;
  const b = u.uSeeB.value;
  const out = [a.clone(), a.clone().setY(a.y + 0.7)];
  // The rod rises to its tip (about 1 above the middle, a third of the way out), then the line comes down to the bobber.
  for (let k = 0.1; k <= 1.001; k += 0.15) out.push(a.clone().lerp(b, k).setY(k < 0.35 ? a.y + (k / 0.35) * 0.95 : a.y + 0.95 + (b.y - a.y - 0.95) * ((k - 0.35) / 0.65)));
  return out;
}

/** The park's lamp posts (outdoors/lakeScene.ts) and how far gone each is. */
let posts: { x: number; z: number; k: number }[] = [];
export function setPosts(at: readonly { x: number; z: number }[]): void {
  posts = at.map((p) => ({ x: p.x, z: p.z, k: 0 }));
}
/** 25 Dec: a lamp post in front of the picture goes as a whole (the window left half a post beside the doll). Per frame, after setLakeSee. */
export function clearPosts(yaw: number, dtMs: number, cut: boolean): void {
  const see = seePoints();
  for (const p of posts) {
    if (see.length > 0 || p.k > 0) p.k = seeStep(p.k, see.some((q) => [0.3, 0.9, 1.5].some((y) => crownHides({ x: p.x, y, z: p.z }, POST_NEAR, q, yaw, ISO_PITCH))), dtMs, cut);
  }
  const out = posts.filter((p) => p.k > 0).sort((a, b) => b.k - a.k);
  u.uSeePost.value.forEach((v, i) => (out[i] ? v.set(out[i].x, out[i].k, out[i].z) : v.set(0, 0, 0)));
}

const HEAD = `
uniform vec3 uSeeA;
uniform vec3 uSeeB;
uniform float uSeeK;
uniform float uSeeUp;
uniform vec3 uSeePost[2];
float seeDot(vec2 p) {
  vec2 q = floor(mod(p, 4.0));
  vec2 h = floor(q * 0.5);
  vec2 l = mod(q, 2.0);
  return (4.0 * mod(3.0 * l.x + 2.0 * l.y, 4.0) + mod(3.0 * h.x + 2.0 * h.y, 4.0) + 0.5) / 16.0;
}`;
const BODY = `
  if (uSeePost[0].y > 0.0 || uSeePost[1].y > 0.0) {
    vec3 seeW = transpose(mat3(viewMatrix)) * (-vViewPosition - viewMatrix[3].xyz);
    for (int i = 0; i < 2; i++) if (seeW.y > 0.1 && distance(seeW.xz, uSeePost[i].xz) < ${POST_R.toFixed(2)} && uSeePost[i].y > seeDot(gl_FragCoord.xy)) discard;
  }
  if (uSeeK > 0.0) {
    vec3 seeP = -vViewPosition;
    vec3 seeA = (viewMatrix * vec4(uSeeA, 1.0)).xyz;
    vec3 seeB = (viewMatrix * vec4(uSeeB, 1.0)).xyz;
    vec2 seeD = seeB.xy - seeA.xy;
    float seeT = clamp(dot(seeP.xy - seeA.xy, seeD) / max(dot(seeD, seeD), 1e-4), 0.0, 1.0);
    float seeR = min(distance(seeP.xy, seeA.xy) / ${SEE_BODY.toFixed(2)}, distance(seeP.xy, seeA.xy + seeD * seeT) / ${SEE_LINE.toFixed(2)});
    if (dot(seeP - seeA, viewMatrix[1].xyz) > uSeeUp && seeP.z > mix(seeA.z, seeB.z, seeT) + ${SEE_DEPTH.toFixed(2)} && smoothstep(0.86, 1.02, seeR / uSeeK) < seeDot(gl_FragCoord.xy)) discard;
  }`;

function patch(m: THREE.Material): void {
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${HEAD}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${BODY}`);
  };
  m.customProgramCacheKey = () => `${key}|lake-see`;
}

/**
 * 24 DEC: a figure that walks in front of the picture goes as a whole (a window through a person would leave half a person): its own copies of
 * its materials thin out dot by dot, no sorting trouble. Set `k`: 0 = there .. 1 = gone.
 */
export function thinOut(root: THREE.Object3D): { k: number } {
  const gone = { value: 0 };
  const thin = (m: THREE.Material): THREE.Material => {
    if (m.transparent) return m;
    const c = m.clone();
    c.onBeforeCompile = (sh, r) => {
      m.onBeforeCompile.call(c, sh, r);
      sh.uniforms.uGone = gone;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${HEAD}\nuniform float uGone;`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uGone > seeDot(gl_FragCoord.xy)) discard;');
    };
    c.customProgramCacheKey = () => `${m.customProgramCacheKey()}|thin-out`;
    return c;
  };
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = Array.isArray(o.material) ? o.material.map(thin) : thin(o.material as THREE.Material);
  });
  return { get k() { return gone.value; }, set k(v) { gone.value = v; } };
}

/**
 * Lets the window cut through every solid mesh under `root` but those in `skip`. The shared palette materials are copied (another place
 * never gets the shader); `own` = materials this place animates itself (the lamps' glass): changed in place.
 */
export function cutForCatch(root: THREE.Object3D, skip: ReadonlySet<THREE.Object3D> = new Set(), own: ReadonlySet<THREE.Material> = new Set()): void {
  const copies = new Map<THREE.Material, THREE.Material>();
  const cut = (m: THREE.Material): THREE.Material => {
    if (m.transparent || !(m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshLambertMaterial)) return m;
    let c = copies.get(m);
    if (!c) {
      c = own.has(m) ? m : m.clone();
      if (c !== m) {
        c.onBeforeCompile = m.onBeforeCompile; // clone() does not carry these two
        c.customProgramCacheKey = m.customProgramCacheKey;
      }
      patch(c);
      copies.set(m, c);
    }
    return c;
  };
  const walk = (o: THREE.Object3D): void => {
    if (skip.has(o)) return;
    if (o instanceof THREE.Mesh) o.material = Array.isArray(o.material) ? o.material.map(cut) : cut(o.material as THREE.Material);
    o.children.forEach(walk);
  };
  walk(root);
}
