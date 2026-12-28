// R22-LOOK THE WOODLAND'S SEASON: always the town's (shared squareFestivalAt: snow; townSeason3d.ts: spring / summer / autumn / winter
// leaves), so the road from the square never leads into another time of year. Looks only. `?season=midwinter` and `?tseason=` force one.
import * as THREE from 'three';
import { seasonForceFrom, seasonLookAt, squareFestivalAt, TOWN_SEASON_TINTS, townLeaf, type PaletteName, type TownSeason } from '@pixel-hotel/shared';
import { pageSearch } from '../../api/pageQuery.ts';
import { hex } from '../kit.ts';
import { seasonOfPage } from '../square/townSeason3d.ts';

/** festive = the festival's own pieces too (dressed trees); without it only the snow. */
export interface WoodsDress { snow: boolean; season: TownSeason; festive?: boolean }

export function woodsDress(nowMs = Date.now()): WoodsDress {
  const force = seasonForceFrom(pageSearch());
  return { snow: squareFestivalAt(nowMs, force)?.snow ?? false, season: seasonOfPage(nowMs), festive: seasonLookAt(nowMs, force)?.festive === true };
}

const RAMP: readonly PaletteName[] = ['pine', 'forest', 'green', 'lime'];

/** Turns the greens in col[from..] into the season's leaves, light for light (bark and berries stay). Under snow leaves keep their green. */
export function seasonGreens(col: number[], from: number, d: WoodsDress): void {
  if (d.snow || Object.keys(TOWN_SEASON_TINTS[d.season].leaf).length === 0) return;
  const was = RAMP.map((n) => new THREE.Color(hex(n)));
  const now = RAMP.map((n) => new THREE.Color(hex(townLeaf(d.season, n))));
  for (let i = from; i < col.length; i += 3) {
    const [r, g, b] = [col[i]!, col[i + 1]!, col[i + 2]!];
    if (g <= r * 1.05 || g <= b * 1.05) continue;
    let k = 0;
    while (k < RAMP.length - 2 && g > was[k + 1]!.g) k++;
    const t = Math.max(0, Math.min(1, (g - was[k]!.g) / (was[k + 1]!.g - was[k]!.g)));
    col[i] = now[k]!.r + (now[k + 1]!.r - now[k]!.r) * t;
    col[i + 1] = now[k]!.g + (now[k + 1]!.g - now[k]!.g) * t;
    col[i + 2] = now[k]!.b + (now[k + 1]!.b - now[k]!.b) * t;
  }
}

/** How much each point faces the snow: its normal's y; on a spruce the shoulders of every skirt, so the green rims stay. */
export function snowUps(nrm: ArrayLike<number>, col: ArrayLike<number>, spruce: boolean, from = 0): number[] {
  const out: number[] = [];
  for (let i = from; i < nrm.length; i += 3) {
    const up = nrm[i + 1]!;
    const leaf = spruce && col[i + 1]! > col[i]! && up > 0.1;
    out.push(leaf ? 0.3 + Math.max(0, up - 0.58) * 2.6 : up); // foliage.ts pineSkirt: 0.58 on the rim, 0.8 at the top
  }
  return out;
}

/** GLSL: snow on what faces up, with a crisp ragged rim. `up` = snowUps, `at` = the world point. */
export const SNOW_CAP_GLSL = `
float snowCap(float up, vec3 at, float from) {
  float n = sin(at.x * 5.1 + at.z * 2.3) * sin(at.z * 4.7 - at.y * 3.9) * 0.13;
  return smoothstep(from, from + 0.07, up + n);
}`;
export const snowRgb = (): string => {
  const c = new THREE.Color(hex('white')).lerp(new THREE.Color(hex('silver')), 0.22).lerp(new THREE.Color('#9cc4ff'), 0.3).multiplyScalar(0.9); // cool like the square's (25 Dec)
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};

/** Snow on the top faces of a finished group (bridge, jetty, signs, logs): its materials are cloned, so shared ones stay clean. */
export function snowOn(group: THREE.Object3D, from: number, skip: THREE.Material): void {
  const made = new Map<THREE.Material, THREE.Material>();
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || o.material === skip || !(o.material instanceof THREE.MeshStandardMaterial)) return;
    if (o.material.emissiveIntensity > 0 && o.material.emissive.getHex() !== 0) return;
    let m = made.get(o.material);
    if (!m) {
      m = o.material.clone();
      m.customProgramCacheKey = () => `woods-snow:${from}`;
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnowAt;\nvarying float vSnowUp;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnowAt = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSnowUp = normalize(mat3(modelMatrix) * normal).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSnowAt;\nvarying float vSnowUp;\n${SNOW_CAP_GLSL}`)
          .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, ${snowRgb()}, snowCap(vSnowUp, vSnowAt, ${from.toFixed(2)}));`);
      };
      made.set(o.material, m);
    }
    o.material = m;
  });
}
