// A subtle fresnel RIM on the blocky figures, so a person reads against the room (K0 Readability, VS 5).
// Two shared materials (matte, metal) for EVERY figure: the rim colour is ONE shared uniform, so a place can retint all people at
// once (setPeopleRim) without new materials or draw calls. Soft by design: it only lifts the silhouette edge, never a hard outline.
import * as THREE from 'three';
import { AVATAR_MATS } from '../rig3d.ts';
import { addDetail } from '../rugged/detailTex.ts';
import { addSheen, addSky, addWingGlow, FX_MATS } from './rarityFx.ts';

/** Rim colours by place feel (warm indoors, cool in the crypt and mine). */
export const RIM_WARM = '#ffd9a0';
export const RIM_COOL = '#9cc8ff';
const rimColor = { value: new THREE.Color(RIM_WARM) };
const STRENGTH = 0.32;
const POWER = 2.4;
/** Warm fill on warm (skin-like) albedo, so a face stays warm and readable under cool night light (tester 2 Dec: grey mask at the door). */
const SKIN_FILL = 0.3;
/** RUN 3D-5 #13: pure white albedo clips under the lamps and tone mapping, so a white hood or hair read as one flat box (no shading).
 *  Near-white surfaces (every channel high, linear) are dimmed by up to this share, so their light and shade show again; cream,
 *  silver and every coloured piece are untouched. */
const WHITE_DIM = 0.22;
/** RUN 3D-5 #14: a soft warm lift of every person's own colours (people only, no light, no draw call), so a figure far from the lamps
 *  (the tavern door at night) keeps its colours instead of going grey; the room's lighting look is unchanged. */
const PEOPLE_FILL = 0.12;

/** Retints the rim of every person at once (a colour string; call on entering a place). */
export function setPeopleRim(color: string): void {
  rimColor.value.set(color);
}

/** Draws something without the rim (the ink-lined doll of a drawn screen: tavern/tapDoll3d.ts), then puts it back. */
export function withoutRim(draw: () => void): void {
  const kept = rimColor.value;
  rimColor.value = NO_RIM;
  draw();
  rimColor.value = kept;
}
const NO_RIM = new THREE.Color(0);

function rimmed(base: THREE.Material, extra?: typeof addSheen, extraKey = 'sheen', strength = STRENGTH, skin = 1, fill = 1): THREE.Material {
  if (!(base instanceof THREE.MeshStandardMaterial)) return base;
  const m = base.clone();
  m.onBeforeCompile = (sh) => {
    extra?.(sh);
    sh.uniforms.rimColor = rimColor;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n  diffuseColor.rgb *= 1.0 - smoothstep(0.55, 0.9, min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b)) * ${WHITE_DIM.toFixed(2)};`)
      .replace('#include <opaque_fragment>', `float rimK = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), ${POWER.toFixed(1)});\n  outgoingLight += rimColor * rimK * ${strength.toFixed(2)};\n  float skinK = clamp((diffuseColor.r - diffuseColor.b) * 3.0, 0.0, 1.0) * step(0.45, diffuseColor.r);\n  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.72, 0.5) * skinK * ${(SKIN_FILL * skin).toFixed(2)};\n  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.86, 0.7) * ${(PEOPLE_FILL * fill).toFixed(2)};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `peopleRim${strength}${POWER}${SKIN_FILL}${WHITE_DIM}${PEOPLE_FILL * fill}${skin}${extra ? extraKey : ''}`;
  return m;
}

function litMat(base: THREE.Material, add: typeof addSky, key: string, first?: typeof addSheen): THREE.Material {
  const m = rimmed(base, first);
  const rim = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    rim.call(m, sh, r);
    add(sh);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

/** The figure materials by kind: AVATAR_MATS with the rim on the lit ones (built once, shared by every person); EI-A1 adds the
 *  rarity kinds: sheen (the rimmed metal with the 4 s sweep), spark (glints) and ember (rising embers), blocky/rarityFx.ts. */
export const BLOCKY_MATS: typeof AVATAR_MATS = {
  matte: rimmed(AVATAR_MATS.matte),
  metal: rimmed(AVATAR_MATS.metal),
  glow: AVATAR_MATS.glow,
  sheen: rimmed(AVATAR_MATS.metal, addSheen),
  spark: FX_MATS.spark,
  ember: FX_MATS.ember,
  // WINGS 10 DEC: the moth wings carry their own light (rarityFx.ts addWingGlow), applied AFTER the rim so the people rim and the
  // warm fills do not wash their colours out to pink under the tavern lamps; their own bones move them.
  wing: litMat(AVATAR_MATS.wing, addWingGlow, 'peopleWing2'),
  sky: litMat(AVATAR_MATS.sky, addSky, 'peopleSky1'),
};

let detailed: typeof AVATAR_MATS | null = null;
/** The same materials with the shared detail layers (Proportions.detail): one texture for every doll, no draw call more. A softer rim: on
 *  worn cloth the full one read as mist. */
export function detailMats(): typeof AVATAR_MATS {
  detailed ??= {
    ...BLOCKY_MATS,
    matte: rimmed(AVATAR_MATS.matte, addDetail, 'detail', 0.12, 0.5, 1.9),
    metal: rimmed(AVATAR_MATS.metal, addDetail, 'detail', 0.12, 0.5, 1.9),
    sheen: rimmed(AVATAR_MATS.metal, (sh) => { addDetail(sh); addSheen(sh); }, 'detailSheen', 0.12, 0.5, 1.9),
    wing: litMat(AVATAR_MATS.wing, addWingGlow, 'detailWing', addDetail),
  };
  return detailed;
}
