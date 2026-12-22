// M1 22 DEC: the cave MIST and the world-wide rock texture, as small shader patches (no extra pass, light or draw call).
// mist(): a mine material fades into the band's mist colour with the distance on SCREEN from the avatar. It mixes after tone mapping, in
// display colours, so it lands exactly on the scene background: the rock mass has no edge and there is no black void.
// worldRock(): wall sides and tops take their texture from the world position, so stones run on over the cells instead of repeating.
import * as THREE from 'three';

/** Screen distance (world units across) where the mist starts and where it is full. */
export const MIST_FROM = 3.8;
export const MIST_TO = 12.5;

const U = { uMistAt: { value: new THREE.Vector2() }, uMistG: { value: new THREE.Vector2(0, 1) }, uMistCol: { value: new THREE.Vector3() } };

/** Every frame: where the avatar stands and the camera's ground direction. */
export function setMistView(x: number, z: number, g: { x: number; z: number }): void {
  U.uMistAt.value.set(x, z);
  U.uMistG.value.set(g.x, g.z);
}

export function setMistColour(css: string): void {
  const c = new THREE.Color(css).convertLinearToSRGB();
  U.uMistCol.value.set(c.r, c.g, c.b);
}

type Patch = (sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => void;

/** Adds a shader patch after the ones a material already has. */
export function patchMaterial(m: THREE.Material, key: string, patch: Patch): void {
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    patch(sh);
  };
  m.customProgramCacheKey = () => `${prevKey}|${key}`;
}

/** `max` = how much of the mist a far piece takes (ore keeps some of its own colour, so it lures from afar). */
export function mist<T extends THREE.Material>(m: T, max: number): T {
  patchMaterial(m, `mist${max}`, (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMistW;').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
  vec4 mistW = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  mistW = instanceMatrix * mistW;
#endif
  vMistW = (modelMatrix * mistW).xyz;`,
    );
    // Along the view the ground is foreshortened by half (the 30 degree tilt), so half the distance counts there.
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMistW;\nuniform vec2 uMistAt;\nuniform vec2 uMistG;\nuniform vec3 uMistCol;')
      .replace(
        '#include <colorspace_fragment>',
        `#include <colorspace_fragment>
  vec2 mistD = vMistW.xz - uMistAt;
  float mistR = length(vec2(dot(mistD, vec2(uMistG.y, -uMistG.x)), dot(mistD, uMistG) * 0.5));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uMistCol, smoothstep(${MIST_FROM.toFixed(1)}, ${MIST_TO.toFixed(1)}, mistR) * ${max.toFixed(2)});`,
      );
  });
  return m;
}

/** The texture spans `span` world units; sides run along the wall, tops lie on the ground plane. For instanced blocks turned by quarters. */
export function worldRock<T extends THREE.Material>(m: T, span: number, top: boolean): T {
  patchMaterial(m, `rock${span}${top}`, (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
#if defined(USE_MAP) && defined(USE_INSTANCING)
  vec3 rockW = (instanceMatrix * vec4(transformed, 1.0)).xyz;
  vec3 rockN = mat3(instanceMatrix) * normal;
  vMapUv = ${top ? 'vec2(rockW.x, -rockW.z)' : 'vec2(abs(rockN.x) > abs(rockN.z) ? rockW.z : rockW.x, rockW.y)'} / ${span.toFixed(1)};
  #ifdef USE_EMISSIVEMAP
  vEmissiveMapUv = vMapUv;
  #endif
#endif`,
    );
  });
  return m;
}
