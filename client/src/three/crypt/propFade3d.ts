// C2 A CLEAR FIGHTING SPOT (22 Dec; 24 Dec: no see-through dots any more): loose things (crates, bones, barrels) that stand between the camera
// and the avatar or its foe SINK into the floor while a fight is on, until only their top still shows; whole and unsquashed, as the walls drop
// to a stub. A prop is one piece: every corner carries the prop's middle and height (attribute aPf), so it goes down as a whole. One set of
// uniforms for every prop of the crypt, no extra draw call. Walls have their own cut-away (cryptLayout.ts wallCut).
import * as THREE from 'three';

const uniforms = {
  /** x, z of the avatar; x, z of the foe. */
  uPfAt: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** Ground direction toward the camera. */
  uPfG: { value: new THREE.Vector2(0, 1) },
  /** 0..1 (0 = off). */
  uPfOn: { value: 0 },
};
/** This much of a sunken prop still stands out of the floor (units): it is still in your way, so you must see it. */
export const PROP_STUB = 0.24;

const smooth = (a: number, b: number, v: number): number => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Pure: 0..1 how much a prop at offset (dx, dz) from a body stands in the way, camera direction g (unit). */
export function inTheWay(dx: number, dz: number, g: { x: number; z: number }): number {
  const along = dx * g.x + dz * g.z;
  const side = Math.abs(dx * g.z - dz * g.x);
  return smooth(-0.1, 0.35, along) * (1 - smooth(1.7, 2.1, along)) * (1 - smooth(0.7, 1.0, side));
}

/** How far a thing of its own (a breakable) at (x, z) sinks now: 0..1 (the same sum as the shader's). */
export function propSink(x: number, z: number): number {
  const on = uniforms.uPfOn.value;
  if (on < 0.01) return 0;
  const a = uniforms.uPfAt.value;
  const g = { x: uniforms.uPfG.value.x, z: uniforms.uPfG.value.y };
  return on * Math.max(inTheWay(x - a.x, z - a.y, g), inTheWay(x - a.z, z - a.w, g));
}

const COMMON = `#include <common>
attribute vec3 aPf;
uniform vec4 uPfAt;
uniform vec2 uPfG;
uniform float uPfOn;
float pfWay(vec2 v) {
  float along = dot(v, uPfG);
  float side = abs(v.x * uPfG.y - v.y * uPfG.x);
  return smoothstep(-0.1, 0.35, along) * (1.0 - smoothstep(1.7, 2.1, along)) * (1.0 - smoothstep(0.7, 1.0, side));
}`;
const VERT = `#include <begin_vertex>
  transformed.y -= max(pfWay(aPf.xy - uPfAt.xy), pfWay(aPf.xy - uPfAt.zw)) * uPfOn * max(0.0, aPf.z - ${PROP_STUB.toFixed(2)});`;

const twins = new WeakMap<THREE.Material, THREE.Material>();

/** The crypt's own copy of a shared prop material, with the sinking (the tavern shares the originals). */
export function fadeTwin(src: THREE.Material): THREE.Material {
  let t = twins.get(src);
  if (!t) {
    t = src.clone();
    const own = src.onBeforeCompile;
    const key = src.customProgramCacheKey();
    const m = t;
    t.onBeforeCompile = (sh, r) => {
      own.call(m, sh, r);
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', COMMON).replace('#include <begin_vertex>', VERT);
    };
    t.customProgramCacheKey = () => `${key}|propSink1`;
    twins.set(src, t);
  }
  return t;
}

/** Tells a merged batch of props (world units) which prop every triangle belongs to: `at` = the middles; `stay` = this one never sinks (it burns). */
export function markProps(geo: THREE.BufferGeometry, at: readonly { x: number; z: number; stay: boolean }[]): void {
  const pos = geo.getAttribute('position');
  const idx = geo.index;
  const n = idx ? idx.count : pos.count;
  const own = new Int32Array(pos.count).fill(-1);
  const tall = at.map(() => 0);
  const corner = (i: number): number => (idx ? idx.getX(i) : i);
  for (let i = 0; i + 2 < n; i += 3) {
    const v = [corner(i), corner(i + 1), corner(i + 2)] as const;
    const x = (pos.getX(v[0]) + pos.getX(v[1]) + pos.getX(v[2])) / 3;
    const z = (pos.getZ(v[0]) + pos.getZ(v[1]) + pos.getZ(v[2])) / 3;
    let best = 0;
    let bd = Infinity;
    at.forEach((p, k) => {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) [best, bd] = [k, d];
    });
    for (const c of v) {
      own[c] = best;
      tall[best] = Math.max(tall[best]!, pos.getY(c));
    }
  }
  const out = new Float32Array(pos.count * 3);
  own.forEach((p, i) => {
    const a = at[p];
    if (!a) return;
    out.set([a.x, a.z, a.stay ? 0 : tall[p]!], i * 3);
  });
  geo.setAttribute('aPf', new THREE.BufferAttribute(out, 3));
}

/** How long a prop takes to go down or come up, and the foes' place to follow (s): never a jump when another foe steps closer. */
const EASE_S = 0.22;
const goal = new THREE.Vector4();

/** Every frame: how much (0..1), the avatar and the middle of its foes (world units), the ground direction to the camera. No `dtS` = at once. */
export function setPropFade(on: number, a: { x: number; z: number }, foe: { x: number; z: number } | null, g: { x: number; z: number }, dtS = Infinity): void {
  const f = foe ?? a;
  goal.set(a.x, a.z, f.x, f.z);
  // Out of a fight the place may jump (nothing is sunk), in one it glides.
  const k = 1 - Math.exp(-dtS / EASE_S);
  if (uniforms.uPfOn.value < 0.02) uniforms.uPfAt.value.copy(goal);
  else uniforms.uPfAt.value.lerp(goal, k);
  uniforms.uPfOn.value += (on - uniforms.uPfOn.value) * k;
  uniforms.uPfG.value.set(g.x, g.z).normalize();
}
