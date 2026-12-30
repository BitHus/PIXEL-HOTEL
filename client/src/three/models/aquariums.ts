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
  /** The top of the sand and the water's skin: every fin stays between them (closer together in the bowl, which draws in above and below). */
  floor: number;
  top: number;
  /** How far before the middle (a tank on the wall). */
  z?: number;
  /** How many fish fit. */
  fish: number;
  /** How long a fish is drawn in it: the lightest and the heaviest there is (shared fishDrawLength). The longest still turns round inside. */
  long: { min: number; max: number };
}
/** Every furniture type that shows your fish. 30 Dec, evening (owner: too small, a post hides them): the tanks use their whole cell and have no posts, so
 *  the fish are drawn about 1.3 to 1.7 times as long as in the first ones. */
export const AQUARIUMS: Readonly<Record<string, AquariumSpec>> = {
  fish_tank: { glass: { x: 0.432, z: 0.419 }, box: { hx: 0.27, hy: 0.15, hz: 0.12, cy: 0.49 }, floor: 0.225, top: 0.725, fish: 3, long: { min: 0.28, max: 0.64 } },
  fish_bowl: { glass: { r: 0.332 }, box: { hx: 0.14, hy: 0.03, hz: 0.08, cy: 0.65 }, floor: 0.49, top: 0.81, fish: 1, long: { min: 0.25, max: 0.52 } },
  column_tank: { glass: { r: 0.338 }, box: { hx: 0.14, hy: 0.4, hz: 0.08, cy: 0.95 }, floor: 0.38, top: 1.46, fish: 3, long: { min: 0.26, max: 0.54 } },
  porthole_tank: { glass: { x: 0.4, z: 0.205 }, box: { hx: 0.155, hy: 0.055, hz: 0.02, cy: 0.79 }, floor: 0.56, top: 1.075, z: 0.24, fish: 2, long: { min: 0.18, max: 0.322 } },
  long_tank: { glass: { x: 0.914, z: 0.421 }, box: { hx: 0.74, hy: 0.12, hz: 0.14, cy: 0.67 }, floor: 0.37, top: 0.915, fish: 5, long: { min: 0.29, max: 0.64 } },
};
/** How far a fish reaches above, below and around its middle (its tail swinging, outdoors/fishSwimMat.ts swimReach), as a part of its length. */
export interface FishTall { up: number; down: number; reach: number }
/** Never closer to the glass than this. */
const GAP = 0.006;
/** The length a fish is drawn at: a little smaller as a whole when the water is too shallow for its fins (an angelfish), or the glass too near to turn. */
export const fishFits = ({ glass, floor, top }: AquariumSpec, long: number, { up, down, reach }: FishTall): number =>
  Math.min(long, (top - floor - 0.03) / (up + down), (('r' in glass ? glass.r : Math.min(glass.x, glass.z)) - 0.02) / reach);
/** The water a fish of this length may use: it can turn round anywhere in it and never touches the glass, the sand or the water's skin. */
export function swimBox({ glass, box, floor, top }: AquariumSpec, long: number, { up, down, reach: far }: FishTall): AquariumSpec['box'] {
  const reach = far * long + GAP;
  const room = 'r' in glass ? { x: (glass.r - reach) * 0.86, z: (glass.r - reach) * 0.5 } : { x: glass.x - reach, z: glass.z - reach };
  const small = (own: number, free: number): number => Math.max(0.004, Math.min(own, free));
  const [lo, hi] = [floor + down * long + 0.01, top - up * long - 0.01];
  const hy = small(box.hy, (hi - lo) / 2);
  const hx = small(box.hx, room.x);
  // Shallower than it is wide, so a big fish still shows its flank most of the time.
  return { hx, hy, hz: small(Math.min(box.hz, Math.max(0.02, hx * 0.6)), room.z), cy: Math.max(lo + hy, Math.min(hi - hy, box.cy)) };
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
