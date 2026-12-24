// RT1 CRYPT NOT A VOID (FIXLIST M-2, docs/RESEARCH-RETURN-D2D7-7DEC.md): the crypt no longer floats in black. Under and around the
// whole floor lies ONE stone-and-rubble GROUND (a single plane, 1 draw call) just below the floor tiles, and it fades by distance from
// the avatar into the cool blue-grey fog (the scene fog colour), so the dark stays dark but reads as a place, not as a hole. The same
// fade goes on the dim rock silhouettes (cryptMap3d ghost walls). It shows nothing of the layout: the ground is the same everywhere.
// Draws only.
import * as THREE from 'three';
import { flagsField, paintField } from '../fx/surfaceTiles.ts';
import { pixelTexture } from '../kit.ts';

/** The ground sits just under the floor tiles (they run from -0.06 to 0): explored floor keeps a thin step over it. */
const GROUND_Y = -0.065;
/** How far the ground reaches past the map on each side (units): the fog has eaten it long before. */
const GROUND_PAD = 40;
/** The fade toward the fog around the avatar (units, on the ground): clear inside FADE_NEAR, all fog past FADE_FAR. */
export const FADE_NEAR = 5.5;
export const FADE_FAR = 15;

/** Shared by every material that fades around the avatar (one uniform object, so one update per frame moves them all). */
export interface FadeUniforms {
  uRtCenter: { value: THREE.Vector2 };
  uRtNear: { value: number };
  uRtFar: { value: number };
  /** How far toward the fog the far end goes (1 = all fog, 0 = no fade). */
  uRtMax: { value: number };
}

export function fadeUniforms(near = FADE_NEAR, far = FADE_FAR, max = 1): FadeUniforms {
  return { uRtCenter: { value: new THREE.Vector2() }, uRtNear: { value: near }, uRtFar: { value: far }, uRtMax: { value: max } };
}

/**
 * Mixes a material's final colour toward the scene fog colour by its ground distance from the avatar (after three's own fog, so the
 * view-depth fog still works on top). Works for plain and instanced meshes. The material must sit in a scene with fog.
 */
export function fadeToFog(mat: THREE.Material, u: FadeUniforms): void {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRtGround;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
#ifdef USE_INSTANCING
  vRtGround = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xz;
#else
  vRtGround = (modelMatrix * vec4(transformed, 1.0)).xz;
#endif`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRtGround;\nuniform vec2 uRtCenter;\nuniform float uRtNear;\nuniform float uRtFar;\nuniform float uRtMax;')
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(uRtNear, uRtFar, distance(vRtGround, uRtCenter)) * uRtMax);
#endif`,
      );
  };
  mat.customProgramCacheKey = () => 'rt1-fade';
}

/** Rough crypt ground: big sunken slabs in two close dark tones, one tile over 2 x 2 units (24 DEC: the loose rubble and pale chips flickered). */
function rubbleTexture(): THREE.CanvasTexture {
  return pixelTexture(64, (g) => paintField(g, flagsField(64, 64, 21, 32, 14, [0.94, 1, 1.05, 0.98], 0.6, 0.05), { body: '#26222d', shade: '#17141c', lit: '#48414f', gap: '#1b1821' }));
}

export class CryptGround3d {
  readonly mesh: THREE.Mesh;
  private readonly tex = rubbleTexture();

  constructor(parent: THREE.Object3D, u: FadeUniforms) {
    const mat = new THREE.MeshLambertMaterial({ map: this.tex });
    fadeToFog(mat, u);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    parent.add(this.mesh);
  }

  /** A new floor: the ground covers the map plus GROUND_PAD on each side, one texture tile per 2 x 2 blocks. */
  setFloor(cols: number, rows: number): void {
    const w = cols + GROUND_PAD * 2;
    const d = rows + GROUND_PAD * 2;
    this.mesh.scale.set(w, 1, d);
    this.mesh.position.set(cols / 2, GROUND_Y, rows / 2);
    this.tex.repeat.set(w / 2, d / 2);
  }
}
