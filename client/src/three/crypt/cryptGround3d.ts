// RT1 CRYPT NOT A VOID (FIXLIST M-2, docs/RESEARCH-RETURN-D2D7-7DEC.md): the crypt no longer floats in black. Under and around the
// whole floor lies ONE stone-and-rubble GROUND (a single plane, 1 draw call) just below the floor tiles, and it fades by distance from
// the avatar into the cool blue-grey fog (the scene fog colour), so the dark stays dark but reads as a place, not as a hole. The same
// fade goes on the dim rock silhouettes (cryptMap3d ghost walls). It shows nothing of the layout: the ground is the same everywhere.
// Draws only.
import * as THREE from 'three';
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

/** Rough crypt ground: dark warm rock set with loose rubble and a few bone-pale chips, light from the top-left (seamless 32 px tile). */
function rubbleTexture(): THREE.CanvasTexture {
  return pixelTexture(32, (g, rnd) => {
    g.fillStyle = '#211e28';
    g.fillRect(0, 0, 32, 32);
    // Broad worn patches (two slate values) so the tile never reads as one flat sheet.
    g.fillStyle = '#26222d';
    for (let i = 0; i < 10; i++) g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 3 + Math.floor(rnd() * 5), 2 + Math.floor(rnd() * 3));
    // Rubble stones: a body, a lit top-left edge, a dark bottom-right edge (wrapping at the tile edge keeps it seamless).
    const px = (x: number, y: number, w: number, h: number, c: string): void => {
      g.fillStyle = c;
      for (const ox of [0, -32]) for (const oy of [0, -32]) g.fillRect(x + ox, y + oy, w, h);
    };
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(rnd() * 32);
      const y = Math.floor(rnd() * 32);
      const w = 2 + Math.floor(rnd() * 3);
      const h = 2 + Math.floor(rnd() * 2);
      px(x, y + h, w + 1, 1, '#121016');
      px(x + w, y, 1, h + 1, '#121016');
      px(x, y, w, h, rnd() < 0.5 ? '#37313f' : '#302b38');
      px(x, y, w, 1, '#4a4352');
      px(x, y, 1, h, '#4a4352');
    }
    // Pale chips (old bone and mortar) and dark cracks.
    for (let i = 0; i < 5; i++) px(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 1, 1, '#6b6370');
    g.fillStyle = '#131118';
    for (let i = 0; i < 6; i++) {
      let x = Math.floor(rnd() * 32);
      let y = Math.floor(rnd() * 32);
      for (let s = 0; s < 4; s++) {
        g.fillRect(x, y, 1, 1);
        x = (x + (rnd() < 0.5 ? 1 : 0)) % 32;
        y = (y + 1) % 32;
      }
    }
  });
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

  /** A new floor: the ground covers the map plus GROUND_PAD on each side, one texture tile per block. */
  setFloor(cols: number, rows: number): void {
    const w = cols + GROUND_PAD * 2;
    const d = rows + GROUND_PAD * 2;
    this.mesh.scale.set(w, 1, d);
    this.mesh.position.set(cols / 2, GROUND_Y, rows / 2);
    this.tex.repeat.set(w, d);
  }
}
