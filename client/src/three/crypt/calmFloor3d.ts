// A COOL FLOOR UNDER THE FIGHT (24 Dec, after the sheet crypte.png): the crypt's stones are cool slate, so slime, bone and your doll stand off
// them. The torches used to turn every tile orange, the same colour as the bars, the chests and the skin. Works on the lit colour, so the
// warmth that is left lies where a flame is; while a fight is on the floor round you calms down one step more. Chain it after fadeToFog
// (it reads that hook's ground place and middle). No new light.
import type * as THREE from 'three';

/** How far the lit floor goes to slate: always, and on top of that in a fight. */
export const FLOOR_COOL = 0.5;
export const FLOOR_COOL_FIGHT = 0.28;

export interface CalmFloor {
  /** 0..1: how much of a fight is on. */
  uCalm: { value: number };
}

export function calmFloor(mat: THREE.Material): CalmFloor {
  const u: CalmFloor = { uCalm: { value: 0 } };
  const prev = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.uniforms.uCalm = u.uCalm;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCalm;').replace(
      '#include <opaque_fragment>',
      `float cfL = dot(outgoingLight, vec3(0.3, 0.55, 0.15));
  float cfK = ${FLOOR_COOL.toFixed(2)} + ${FLOOR_COOL_FIGHT.toFixed(2)} * uCalm * (1.0 - smoothstep(3.0, 5.0, distance(vRtGround, uRtCenter)));
  outgoingLight = mix(outgoingLight, cfL * vec3(0.92, 0.98, 1.12), cfK);
#include <opaque_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => `${key}|calm1`;
  return u;
}
