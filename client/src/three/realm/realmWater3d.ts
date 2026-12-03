// REALM WATER LOOK (WG4, docs/PLAN-WORLD-GAMEPLAY.md 3.2): the look of ALL realm water, natural (gen 2 lake, river, sea; the W6 pond) and
// placed (the bucket). The chunk mesher (realmMeshCore.ts waterQuads, also in the worker) makes the faces; this file owns the colours it
// reads from the look table (index R_WATER: top = shallow, side = deep) and the ONE shared see-through material: a calm two-wave shimmer
// and a breathing foam line along the banks (uv.x of each corner = foam), both from the world position and one time uniform, no texture.
// Reduced motion: the time stays still (a still surface, foam without breathing). Draws only; the water rules are shared/src/realm/water.ts.
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import { COL_MAX } from './realmMeshCore.ts';
import type { Rgb } from './realmMesher.ts';

/** Linear rgb of a palette colour (vertex colours are linear). */
function lin(n: PaletteName): Rgb {
  const c = new THREE.Color(PALETTE[PALETTE_NAMES.indexOf(n)]!);
  return [c.r, c.g, c.b];
}
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Water colours (Endesga 32 only; PROPOSAL look, the lakeside's sky/navy family): one cell deep = shallow, WATER_DEEP_AT deep = deep. */
export const WATER_COLORS: { readonly shallow: Rgb; readonly deep: Rgb } = {
  shallow: mixRgb(lin('sky'), lin('cyan'), 0.25),
  deep: mixRgb(lin('sky'), lin('navy'), 0.55),
};

/** The look: opacity, its slow breathing, the shimmer strength, the foam line. */
export const WATER_LOOK = { opacity: 0.82, breathe: 0.03, shimmer: 0.07, foam: 0.75, foamWobble: 0.18 } as const;

export interface RealmWaterMaterial {
  readonly material: THREE.MeshStandardMaterial;
  /** The frame clock (s); held still under reduced motion. */
  update(t: number): void;
  dispose(): void;
}

/** The shared water material (one per chunk view; every chunk's water mesh uses it: +1 draw call per chunk that holds water). */
export function createWaterMaterial(reducedMotion: () => boolean = () => false): RealmWaterMaterial {
  const uTime = { value: 0 };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    // Packed colours are colour / COL_MAX (realmMeshCore.ts): the material colour brings them back.
    color: new THREE.Color(COL_MAX, COL_MAX, COL_MAX),
    transparent: true,
    opacity: WATER_LOOK.opacity,
    roughness: 0.35,
    metalness: 0,
    emissive: new THREE.Color(PALETTE[PALETTE_NAMES.indexOf('navy')]!),
    emissiveIntensity: 0.18,
    depthWrite: false,
  });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;\nvarying float vFoam;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvFoam = uv.x;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;\nvarying float vFoam;\nuniform float uTime;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  {
    float w = sin(vWaterPos.x * 2.7 + uTime * 0.9) * sin(vWaterPos.z * 2.3 - uTime * 0.7);
    diffuseColor.rgb *= 1.0 + w * ${WATER_LOOK.shimmer.toFixed(3)};
    float edge = 0.55 + ${WATER_LOOK.foamWobble.toFixed(3)} * sin(uTime * 1.6 + (vWaterPos.x + vWaterPos.z) * 3.1);
    float foam = smoothstep(edge, 1.0, vFoam);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), foam * ${WATER_LOOK.foam.toFixed(3)});
    diffuseColor.a = mix(diffuseColor.a, 0.95, foam);
  }`,
      );
  };
  return {
    material,
    update(t) {
      if (reducedMotion()) return;
      uTime.value = t;
      material.opacity = WATER_LOOK.opacity + Math.sin(t * 0.8) * WATER_LOOK.breathe;
    },
    dispose() {
      material.dispose();
    },
  };
}
