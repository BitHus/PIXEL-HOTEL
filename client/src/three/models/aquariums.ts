// THE AQUARIUMS (30 Dec): five tanks in one file (art-src/blender/build_aquariums.py, Desktop/Bladen/aquarium-familie.png). Each is three meshes: the wood and iron
// (lit by the room), what lies in the water (a light of its own: an aquarium is lit from above) and the glass with the water. The room merges them by
// material, so every tank of a room together costs three draws; the plants, bubbles and light shafts move in the vertex shader, by one shared clock
// (aquariumClock, set by outdoors/fishShowTank3d.ts), and need nothing per tank. The fish are not in here: those are the player's own.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { Build } from './common.ts';

export interface AquariumSpec {
  /** Inside the glass: its half sizes, or the radius of a round one (cells, the model's own space). */
  glass: { x: number; z: number } | { r: number };
  /** Where a small fish swims: half sizes and the middle's height. A bigger fish keeps further from the glass (swimBox). */
  box: { hx: number; hy: number; hz: number; cy: number };
  /** The top of the gravel: a high back fin above it, a belly never in it. */
  floor?: number;
  /** How far before the middle (a tank on the wall). */
  z?: number;
  /** How many fish fit. */
  fish: number;
  /** How long a fish is drawn in it: the lightest and the heaviest there is (shared fishDrawLength). The longest still turns round inside. */
  long: { min: number; max: number };
}
/** Every furniture type that shows your fish. */
export const AQUARIUMS: Readonly<Record<string, AquariumSpec>> = {
  fish_tank: { glass: { x: 0.397, z: 0.25 }, box: { hx: 0.25, hy: 0.09, hz: 0.09, cy: 0.46 }, fish: 3, long: { min: 0.17, max: 0.45 } },
  fish_bowl: { glass: { r: 0.235 }, box: { hx: 0.1, hy: 0.045, hz: 0.06, cy: 0.755 }, fish: 1, long: { min: 0.15, max: 0.38 } },
  column_tank: { glass: { r: 0.245 }, box: { hx: 0.1, hy: 0.36, hz: 0.06, cy: 0.98 }, fish: 3, long: { min: 0.16, max: 0.4 } },
  porthole_tank: { glass: { x: 0.34, z: 0.13 }, box: { hx: 0.2, hy: 0.08, hz: 0.02, cy: 0.805 }, z: 0.168, fish: 2, long: { min: 0.13, max: 0.24 } },
  long_tank: { glass: { x: 0.885, z: 0.255 }, box: { hx: 0.72, hy: 0.045, hz: 0.09, cy: 0.585 }, floor: 0.47, fish: 5, long: { min: 0.18, max: 0.47 } },
};
/** The water a fish of this length may use: it can turn round anywhere in it and never touches the glass. */
export function swimBox({ glass, box, floor = 0 }: AquariumSpec, long: number): AquariumSpec['box'] {
  const reach = long / 2 + 0.006;
  const room = 'r' in glass ? { x: (glass.r - reach) * 0.86, z: (glass.r - reach) * 0.5 } : { x: glass.x - reach, z: glass.z - reach };
  const small = (own: number, free: number): number => Math.max(0.004, Math.min(own, free));
  return { ...box, cy: Math.max(box.cy, floor + long * 0.19 + box.hy), hx: small(box.hx, room.x), hz: small(box.hz, room.z) };
}
export const AQUARIUM_IDS: readonly string[] = Object.keys(AQUARIUMS);

/** Seconds; stands still with reduced motion. */
export const aquariumClock = { value: 0 };

const WAVE = `#include <begin_vertex>
  float waves = clamp((1.0 - vColor.a) / 0.3, 0.0, 1.0);
  transformed.x += waves * 0.035 * sin(uClock * 1.15 + position.y * 5.0 + position.x * 4.0);
  transformed.z += waves * 0.02 * sin(uClock * 0.9 + position.y * 4.0 + position.z * 5.0 + 1.7);`;
const WATER = `#include <begin_vertex>
  if (uv.x >= 3.0) {
    vColor.a *= 0.65 + 0.35 * sin(uClock * 0.7 + uv.x * 17.0);
    transformed.x += (vColor.a < 0.01 ? 0.03 : 0.0) * sin(uClock * 0.35 + uv.x * 9.0);
  } else if (uv.x >= 2.0) {
    vColor.a *= 0.8 + 0.45 * sin(uClock * 1.3 + position.x * 13.0 + position.z * 9.0);
  } else if (uv.x >= 1.0) {
    float up = fract(uClock * 0.16 / max(uv.y, 0.2) * 0.6 + (uv.x - 1.0) / 0.9);
    transformed.y += up * uv.y;
    transformed.x += 0.012 * sin(uClock * 2.4 + uv.x * 21.0 + up * 6.0);
    vColor.a *= smoothstep(0.0, 0.06, up) * (1.0 - smoothstep(0.93, 1.0, up));
  }`;
function moving<M extends THREE.Material>(m: M, code: string, key: string): M {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uClock = aquariumClock;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uClock;').replace('#include <begin_vertex>', code);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

/** The three materials, made once from the picture of the file. */
export function aquariumMaterials(map: THREE.Texture | null): { wood: THREE.Material; inside: THREE.Material; water: THREE.Material } {
  return {
    wood: new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.78 }),
    inside: moving(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.16 }), WAVE, 'aquarium-in1'),
    water: moving(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), WATER, 'aquarium-water1'),
  };
}

const mats = new WeakMap<THREE.Material, ReturnType<typeof aquariumMaterials>>();
/** One tank out of the file. */
export function aquariumBuild(scene: GLTF['scene'], id: string): Build {
  return (g) => {
    for (const [name, which] of [[id, 'wood'], [`in_${id}`, 'inside'], [`glass_${id}`, 'water']] as const) {
      const o = scene.getObjectByName(name) as THREE.Mesh | undefined;
      if (!o?.isMesh) throw new Error(`${name}: not in the file of the aquariums`);
      const src = o.material as THREE.MeshStandardMaterial;
      let own = mats.get(src);
      if (!own) mats.set(src, (own = aquariumMaterials(src.map)));
      g.add(new THREE.Mesh(o.geometry.clone(), own[which]));
    }
  };
}
