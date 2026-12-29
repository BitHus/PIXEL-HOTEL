// SHOWPIECES (owner 28 Dec): big statues that are only earned (shared/data/trophies.json showpieces). Their shapes come from Meshy, cleaned and made
// light in Blender (art-src/blender/build_dragon_statue.py, build_frog_butler.py): one mesh, one material, at most 4000 triangles, about 300 KB each.
// Few players own one, so each file is fetched only when a room, the bag or a ready row in the Book asks for it (the way of playgroundFurniture.ts):
// until then the blocks of its data stand in, and the room draws the piece again when it is in.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ALCHEMY_PIECES, ARMOURY_PIECES, LAMPS_PIECES, LODGE_PIECES, LORD_PIECES, RUIN_PIECES, SEA_PIECES, SMITHY_PIECES, WIZARD_PIECES } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { fire, type Build } from './common.ts';
import type { LiveRecipe } from './rareFinds.ts';

const FILES: Readonly<Record<string, () => Promise<{ default: string }>>> = {
  stone_dragon: () => import('../../assets/models/dragon-statue.glb?url'),
  frog_butler: () => import('../../assets/models/frog-butler.glb?url'),
  fire_dragon: () => import('../../assets/models/fire-dragon.glb?url'), // as Meshy's helper left it (Desktop/meshy/draakb-28dec)
};
/** THE RACK SETS (28 Dec, art-src/blender/build_rack_sets.py): eight pieces in one file, each a mesh with its furniture id as name, all on one
 *  picture, so a room full of them is still one draw. The first piece somebody needs brings its whole set in.
 *  THE COLOUR SETS (29 Dec, art-src/blender/build_colour_sets.py): six pieces a file, the same way, plus parts that shine or turn. */
const RACKS: readonly { pieces: readonly string[]; file: () => Promise<{ default: string }> }[] = [
  { pieces: LODGE_PIECES, file: () => import('../../assets/models/set-lodge.glb?url') },
  { pieces: ARMOURY_PIECES, file: () => import('../../assets/models/set-armoury.glb?url') },
  { pieces: ALCHEMY_PIECES, file: () => import('../../assets/models/set-alchemy.glb?url') },
  { pieces: SMITHY_PIECES, file: () => import('../../assets/models/set-smithy.glb?url') },
  { pieces: SEA_PIECES, file: () => import('../../assets/models/set-sea.glb?url') },
  { pieces: LORD_PIECES, file: () => import('../../assets/models/set-lord.glb?url') },
  { pieces: LAMPS_PIECES, file: () => import('../../assets/models/set-lamps.glb?url') },
  { pieces: WIZARD_PIECES, file: () => import('../../assets/models/set-wizard.glb?url') },
  { pieces: RUIN_PIECES, file: () => import('../../assets/models/set-ruin.glb?url') },
];
export const SHOWPIECE_IDS: ReadonlySet<string> = new Set([...Object.keys(FILES), ...RACKS.flatMap((r) => r.pieces)]);
/** The pieces whose file is in. */
export const SHOWPIECE_MODELS: Record<string, Build> = {};
export const showpieceLate = (id: string): boolean => SHOWPIECE_IDS.has(id) && !SHOWPIECE_MODELS[id];

const coming = new Map<string, Promise<void>>();
const told: (() => void)[] = [];
/** Runs each time a shape comes in. */
export function onShowpiece(then: () => void): void {
  told.push(then);
}

/** Gets the shape of a showpiece, once; nothing for any other id. A load that failed may be tried again. */
export function loadShowpiece(id: string): Promise<void> {
  const rack = RACKS.find((r) => r.pieces.includes(id));
  const file = rack?.file ?? FILES[id];
  const key = rack?.pieces[0] ?? id; // one trip for a whole set
  if (!file || !showpieceLate(id)) return Promise.resolve();
  let p = coming.get(key);
  if (!p) {
    p = Promise.all([import('three/addons/loaders/GLTFLoader.js'), file()])
      .then(([{ GLTFLoader }, { default: url }]) => new GLTFLoader().loadAsync(url))
      .then((gltf) => {
        for (const p of rack?.pieces ?? [id]) SHOWPIECE_MODELS[p] = rack ? rackBuild(gltf.scene, p) : buildOf(gltf.scene, p);
        for (const then of told) then();
      })
      .finally(() => coming.delete(key));
    coming.set(key, p);
  }
  return p;
}

/** What moves in the colour sets while the piece is on; a tap stops it. */
const MOVES: Readonly<Record<string, Omit<LiveRecipe, 'live'>>> = {
  smithy_grindstone: { roll: -1.5 },
  sea_wheel: { roll: 0.3 },
  sea_ship: { sway: [0.06, 0.24], offStill: true },
};
/** The flames of the colour sets: [size, light, reach]. A light without a wick burns inside its glass. Any other piece: the small candle flame. */
const FLAMES: Readonly<Record<string, readonly [number, number, number]>> = {
  smithy_forge: [0.13, 2.2, 4.5], lamps_brazier: [0.26, 2.6, 5], lamps_post: [0.05, 2.4, 5], lamps_red: [0.03, 1.1, 3], sea_lantern: [0.03, 1.1, 3], lord_candles: [0.05, 1.6, 3.4],
};
/** Lit glass, coals and crystal: the picture of the set with a light of its own, one material per file. */
const lit = new WeakMap<THREE.Material, THREE.MeshStandardMaterial>();
function shining(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let g = lit.get(m);
  if (!g) {
    g = m.clone();
    g.emissive.set('#ffffff');
    g.emissiveMap = m.map;
    g.emissiveIntensity = 0.6;
    lit.set(m, g);
  }
  return g;
}

/** One piece out of a set's file. A node called fire_<id> (fire_<id>_2 ...) is where its small flame burns; glow_<id> shines, turn_<id> moves. */
export function rackBuild(scene: GLTF['scene'], id: string): Build {
  return (g) => {
    scene.updateMatrixWorld(true);
    const o = scene.getObjectByName(id) as THREE.Mesh | undefined;
    if (!o?.isMesh) throw new Error(`${id}: not in the file of its set`);
    g.add(new THREE.Mesh(o.geometry.clone().applyMatrix4(o.matrixWorld), o.material));
    const glow = scene.getObjectByName(`glow_${id}`) as THREE.Mesh | undefined;
    if (glow) g.add(new THREE.Mesh(glow.geometry.clone().applyMatrix4(glow.matrixWorld), shining(glow.material as THREE.MeshStandardMaterial)));
    const turn = scene.getObjectByName(`turn_${id}`) as THREE.Mesh | undefined;
    if (turn) {
      const l = new THREE.Group();
      l.position.copy(turn.position);
      l.userData = { live: true, ...MOVES[id] };
      l.add(new THREE.Mesh(turn.geometry.clone(), turn.material));
      g.add(l);
    }
    if (id === 'lord_crown') {
      // A glint runs over the gold every few seconds.
      const l = new THREE.Group();
      l.position.set(0, 0.3, 0.19);
      l.userData = { live: true, glint: [0.14, 4.5] };
      const ray = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.006), mat('white', 2));
      ray.rotation.z = 0.55;
      l.add(ray);
      g.add(l);
    }
    const [size, light, reach] = FLAMES[id] ?? [0.06, 1.2, 3];
    for (let i = 1; ; i++) {
      const wick = scene.getObjectByName(`fire_${id}${i > 1 ? `_${i}` : ''}`);
      if (!wick) break;
      fire(g, wick.position.x, wick.position.y, wick.position.z, size, i > 1 ? 0 : light, reach);
    }
  };
}

/** The scene as a furniture build. A node called 'fire' is where our own flame comes out: the stone dragon breathes it up and a little forward, the fire dragon guards it in its bowl. */
export function buildOf(scene: GLTF['scene'], id = 'stone_dragon'): Build {
  return (g) => {
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (o.name === 'fire') {
        const { x, y, z } = o.position;
        if (id === 'fire_dragon') fire(g, x, y, z, 0.26, 1.6, 4);
        else fire(g, x, y, z, 0.34, 1.6, 4, 'breath', 0.42);
      }
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = new THREE.Mesh((o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld), o.material as THREE.Material);
      g.add(mesh);
    });
  };
}
