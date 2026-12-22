// C2 A CLEAR FIGHTING SPOT (22 Dec): loose things (crates, urns, bones, barrels) that stand between the camera and the avatar or its foe go
// see-through while a fight is on. A screen-door pattern in the prop's own material (no sorting, no extra draw call, no transparency pass):
// one set of uniforms for every prop of the crypt. Walls have their own cut-away (cryptLayout.ts wallCut).
import * as THREE from 'three';

const uniforms = {
  /** x, z of the avatar; x, z of the foe. */
  uPfAt: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** Ground direction toward the camera. */
  uPfG: { value: new THREE.Vector2(0, 1) },
  /** 0..1 (0 = off). */
  uPfOn: { value: 0 },
};
/** What is left of a prop in the way. */
const KEEP = 0.38;

const VERT = '#include <begin_vertex>\n  vPfW = (modelMatrix * vec4(transformed, 1.0)).xyz;';
const FRAG = `
  if (uPfOn > 0.01) {
    float pfK = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 v = vPfW.xz - (i == 0 ? uPfAt.xy : uPfAt.zw);
      float along = dot(v, uPfG);
      float side = abs(v.x * uPfG.y - v.y * uPfG.x);
      pfK = max(pfK, smoothstep(-0.1, 0.25, along) * (1.0 - smoothstep(1.7, 2.1, along)) * (1.0 - smoothstep(0.6, 0.8, side)));
    }
    ivec2 pfP = ivec2(gl_FragCoord.xy) % 4;
    int pfI = pfP.x + pfP.y * 4;
    float pfB[16] = float[16](0.03, 0.53, 0.16, 0.66, 0.78, 0.28, 0.91, 0.41, 0.22, 0.72, 0.09, 0.59, 0.97, 0.47, 0.84, 0.34);
    if (pfB[pfI] > 1.0 - pfK * uPfOn * ${(1 - KEEP).toFixed(2)}) discard;
  }`;

/** Adds the fade to a material (in place), on top of whatever its own compile hook does. */
export function addPropFade<M extends THREE.Material>(m: M): M {
  const own = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    own.call(m, sh, r);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPfW;').replace('#include <begin_vertex>', VERT);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPfW;\nuniform vec4 uPfAt;\nuniform vec2 uPfG;\nuniform float uPfOn;')
      .replace('#include <color_fragment>', `#include <color_fragment>${FRAG}`);
  };
  m.customProgramCacheKey = () => `${key}|propFade1`;
  return m;
}

const twins = new WeakMap<THREE.Material, THREE.Material>();

/** The crypt's own copy of a shared prop material, with the fade (the tavern shares the originals). */
export function fadeTwin(src: THREE.Material): THREE.Material {
  let t = twins.get(src);
  if (!t) {
    t = src.clone();
    t.onBeforeCompile = src.onBeforeCompile;
    t.customProgramCacheKey = src.customProgramCacheKey;
    addPropFade(t);
    twins.set(src, t);
  }
  return t;
}

/** Every frame: how much (0..1), the avatar and its foe (world units), the ground direction to the camera. */
export function setPropFade(on: number, a: { x: number; z: number }, foe: { x: number; z: number } | null, g: { x: number; z: number }): void {
  uniforms.uPfOn.value = on;
  const f = foe ?? a;
  uniforms.uPfAt.value.set(a.x, a.z, f.x, f.z);
  uniforms.uPfG.value.set(g.x, g.z).normalize();
}
