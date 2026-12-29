// SHOWPIECES (owner 28 Dec): big statues that are only earned (shared/data/trophies.json showpieces). Their shapes come from Meshy, cleaned and made
// light in Blender (art-src/blender/build_dragon_statue.py, build_frog_butler.py): one mesh, one material, at most 4000 triangles, about 300 KB each.
// Few players own one, so each file is fetched only when a room, the bag or a ready row in the Book asks for it (the way of playgroundFurniture.ts):
// until then the blocks of its data stand in, and the room draws the piece again when it is in.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ITEM_SETS } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { AQUARIUM_IDS, aquariumBuild } from './aquariums.ts';
import { brass, fire, glow as lamp, type Build } from './common.ts';
import type { LiveRecipe } from './rareFinds.ts';
import { retryDownload } from './retryDownload.ts';

const FILES: Readonly<Record<string, () => Promise<string>>> = {
  stone_dragon: () => import('../../assets/models/dragon-statue.glb?url').then((m) => m.default),
  frog_butler: () => import('../../assets/models/frog-butler.glb?url').then((m) => m.default),
  fire_dragon: () => import('../../assets/models/fire-dragon.glb?url').then((m) => m.default), // as Meshy's helper left it (Desktop/meshy/draakb-28dec)
};
/** THE RACK SETS (28 Dec, art-src/blender/build_rack_sets.py): eight pieces in one file, each a mesh with its furniture id as name, all on one
 *  picture, so a room full of them is still one draw. The first piece somebody needs brings its whole set in.
 *  THE COLOUR SETS (29 Dec): six pieces a file, the same way, plus parts that shine or turn. A new set needs no line here: `npm run model-import`
 *  makes models/set-<id of its row in ITEM_SETS>.glb and that file is found by its name. */
const SET_FILES = import.meta.glob<string>('../../assets/models/set-*.glb', { query: '?url', import: 'default' });
const RACKS: readonly { pieces: readonly string[]; file: () => Promise<string>; build?: typeof rackBuild }[] = [
  ...ITEM_SETS.flatMap((s) => {
    const file = SET_FILES[`../../assets/models/set-${s.id}.glb`];
    return file ? [{ pieces: s.pieces, file }] : [];
  }),
  // 29 Dec: old crypt furniture made anew out of made pieces (art-src/blender/pack_crypt.py). No set of the rules: they keep their own ways to be earned.
  { pieces: ['skull_lamp', 'skull_trophy'], file: () => import('../../assets/models/crypt-decor.glb?url').then((m) => m.default) },
  // 30 Dec: the fish tanks (models/aquariums.ts).
  { pieces: AQUARIUM_IDS, file: () => import('../../assets/models/aquariums.glb?url').then((m) => m.default), build: aquariumBuild },
  { pieces: ['bone_chair', 'bone_throne', 'coffin_table', 'mimic_chest', 'shard_lantern'], file: () => import('../../assets/models/crypt-furniture.glb?url').then((m) => m.default) },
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
    p = retryDownload(async () => {
      const [{ GLTFLoader }, url] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), file()]);
      return new GLTFLoader().loadAsync(url);
    })
      .then((gltf) => {
        for (const p of rack?.pieces ?? [id]) SHOWPIECE_MODELS[p] = rack ? (rack.build ?? rackBuild)(gltf.scene, p) : buildOf(gltf.scene, p);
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
  smithy_forge: [0.13, 2.2, 4.5], lamps_brazier: [0.16, 2.6, 5], lamps_post: [0.05, 2.4, 5], lamps_red: [0.03, 1.1, 3], sea_lantern: [0.03, 1.1, 3], lord_candles: [0.05, 1.6, 3.4],
};
/** Lit glass, coals and crystal: the picture of the set with a light of its own, one material per file. */
const lit = new WeakMap<THREE.Material, THREE.MeshStandardMaterial>();
function shining(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let g = lit.get(m);
  if (!g) {
    g = m.clone();
    g.emissive.set('#ffffff');
    g.emissiveMap = m.map;
    g.emissiveIntensity = 0.32;
    lit.set(m, g);
  }
  return g;
}

/** The one legendary of the colour sets: over its crystals a heart of light hangs and beats, a gold band with splinters turns round it and sparks go up. A tap lays it still. */
function heartOf(g: THREE.Object3D): void {
  const part = (y: number, how: Omit<LiveRecipe, 'live'>): THREE.Group => {
    const l = new THREE.Group();
    l.position.y = y;
    l.userData = { live: true, offStill: true, ...how };
    g.add(l);
    return l;
  };
  // A cut stone: six sides, flat facets, so it stays a stone and not a lit patch.
  const stone = (to: THREE.Object3D, wide: number, tall: number, m: THREE.Material, x = 0, y = 0, z = 0, sides = 4): void => {
    for (const up of [1, -1]) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(wide, tall, sides, 1, true).toNonIndexed(), m);
      s.geometry.computeVertexNormals();
      if (up < 0) s.rotation.x = Math.PI;
      s.position.set(x, y + (up * tall) / 2, z);
      to.add(s);
    }
  };
  stone(part(1.33, { beat: 0.55, spin: 0.5, bob: [0.02, 0.3] }), 0.17, 0.21, lamp('cyan', 0.35), 0, 0, 0, 6);
  // The gold band that marks a legendary, tilted round the heart, with three splinters on it.
  const ring = part(1.33, { spin: -0.9 });
  const tilt = new THREE.Group();
  tilt.rotation.x = 0.35;
  ring.add(tilt);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.02, 4, 20), brass());
  band.rotation.x = Math.PI / 2;
  tilt.add(band);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    stone(tilt, 0.04, 0.07, lamp('white', 0.5), Math.cos(a) * 0.29, 0, Math.sin(a) * 0.29);
  }
  for (const [x, z, every] of [[-0.24, 0.16, 3.1], [0.26, 0.05, 3.9], [0.02, -0.26, 4.7]] as const) {
    const l = part(0.75, { rise: [0.8, every] });
    l.position.x = x;
    l.position.z = z;
    stone(l, 0.022, 0.03, lamp('white', 1.2));
  }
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
      l.visible = false; // only while it runs
      const ray = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.006), mat('white', 2));
      ray.rotation.z = 0.55;
      l.add(ray);
      g.add(l);
    }
    if (id === 'ruin_crystal') heartOf(g);
    if (id === 'mimic_chest') for (const x of [-0.13, 0.13]) { // it looks at you out of the dark under its lid
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mat('gold', 1.2));
      eye.position.set(x, 0.5, 0.05);
      g.add(eye);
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
