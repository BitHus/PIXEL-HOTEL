// 3D crypt floor view: the DungeonMap (shared/src/dungeon) as INSTANCED floor tiles and wall blocks (only walls that touch the floor),
// wall torches (instanced brackets and flames), props and landmarks by look (cryptModels.ts) MERGED per 8 x 8 block chunk, the stairs
// down and the chests (lids open on the 'chest' event). Only seen blocks are drawn (FogMemory.seen); the rest stays black. Walls
// between the avatar and the camera drop to a stub (cryptLayout.wallCut). A small pool of warm point lights goes to the fires nearest
// the avatar (fixed count: no shader recompiles). Draws only: the rules are in shared/.
import { calmTint, CANDLE_LIGHT, CANDLE_POOL, CANDLE_WHITE, FIRE_WHITE, MOOD_FIRE_KEEP, MOOD_FLOOR_KEEP, MOOD_WALL_KEEP } from './moodCalm.ts';
import * as THREE from 'three';
import { moodDressing, moodPropLook, type DecorProp, type MoodDressing, type DungeonRun, type FloorMood, type MoodSceneData } from '@pixel-hotel/shared';
import { hex, reducedMotion } from '../kit.ts';
import { CryptPuddles3d } from './cryptPuddles3d.ts';
import { flameInstanced } from '../fx/flame3d.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeInto, staticMeshes } from '../room/mergeStatic.ts';
import { isPit, pitCells, CRYPT_CHAMFER, CRYPT_WALL_FRONT, CRYPT_WALL_H, CRYPT_WALL_STUB, evenLowRuns, ghostCells, pillarCells, cellHash, frontWall, floorCells, gateAcrossX, lowWall, propBurns, propFloorCells, propLook, torchCells, SIDES, wallCells, wallCut, wallNorth, type Cell, type PropLook } from './cryptLayout.ts';
import { moodOf, moodScatter } from './cryptMood.ts';
import { buildChest, buildProp, buildStairs, gateMesh, type Fire } from './cryptModels.ts';
import { fadeTwin, markProps } from './propFade3d.ts';
import { CryptPit3d } from './cryptPit3d.ts';
import { calmFloor, type CalmFloor } from './calmFloor3d.ts';
import { CryptGround3d, fadeToFog, fadeUniforms } from './cryptGround3d.ts';
import { CRYPT_LOOK, cryptLook, type CryptLook } from './cryptLook.ts';
import { CryptDressing3d, paletteHex } from './cryptDressing3d.ts';
import { cryptCapTexture, cryptStoneFace, pillarGeometry, rockGeometry, worldScaleSides } from '../fx/wallStone3d.ts';
import { createWaterLook, tagWater, type WaterLook } from '../fx/waterLook3d.ts';
import { CryptBays3d } from './cryptBays3d.ts';
import { CryptClutter3d, type ClutterBreak } from './cryptClutter3d.ts';
import { PUDDLE_ROOMS, clutterSpots, floorTile, roomCells, wallBays, wallLayer, waterCells, type Bay, type RoomCell } from './cryptRooms.ts';
import { floorTiles, layerAttr, layered, wallTiles } from './cryptTiles3d.ts';

/** RT1: dim rock silhouettes stand this tall behind the room (units); on the camera side they stay as low as a front wall. */
const GHOST_H = 1.85;

const FIRE_LIGHTS = 4;

/** True when o is p or inside p. */
function isUnder(o: THREE.Object3D, p: THREE.Object3D): boolean {
  for (let x: THREE.Object3D | null = o; x; x = x.parent) if (x === p) return true;
  return false;
}
const CHUNK = 8;
/** From the middle of a chunk: its corners lie 5.7 further in, so nothing nearer than 12 is left out. */
const PROP_REACH = 18;

const tileGeo = new THREE.BoxGeometry(1, 0.06, 1).translate(0, -0.03, 0);
// No underside (nobody sees it): 10 triangles a cell.
tileGeo.setIndex([...Array.from(tileGeo.index!.array.slice(0, 18)), ...Array.from(tileGeo.index!.array.slice(24, 36))]);
/** Walls further from you than this (units) are lost in the fog on every screen: not drawn. */
const WALL_REACH = 17;
const wallGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
/** WALLS 17 DEC: a wall block with softly chamfered top edges (chunky rounded, like the game's blocks); groups: 0 sides, 1 top. */
// CAVES LOOK 22 DEC (R21-LOOK-W9): half the inset (was 0.06), so the caps of a wall run read as one top with a fine joint, not as loose tiles.
const blockGeo = rockGeometry(0.03, CRYPT_CHAMFER, 0);
/** WALLS 17 DEC round 2: free-standing pillars (cryptLayout.pillarCells) as columns, and the stump a cut pillar drops to. */
const pillarGeo = pillarGeometry(false);
const stumpGeo = pillarGeometry(true);
const PILLAR_STUMP_H = 0.6;
/** Floor next to a wall or pillar darkens this much per wall side (the contact shadow at the wall's foot). */
const FOOT_SHADE = 0.14;
const bracketGeo = new THREE.BoxGeometry(0.1, 0.34, 0.12).translate(0, 0.17, 0);
/** The wall torch flames: the chunky layered flame (fx/flame3d.ts), instanced; matrices flicker them, the shader sways them. */
function cryptFlames(): THREE.InstancedMesh {
  const m = flameInstanced(0.15, 64);
  m.count = 0;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  return m;
}

/**
 * FIXLIST S-11: a wall banner (hangs on the wall block north of its cell, face toward the room): an iron rod with knobs, a swallow-tail
 * cloth (instance colour crimson or navy) and gold (top band, a diamond emblem). Local to the cell centre, floor y = 0. Three geometries
 * for three InstancedMeshes (3 draw calls for every banner of the floor), so a banner can drop with its wall when the wall is cut away.
 */
function wallBannerGeos(): { rod: THREE.BufferGeometry; cloth: THREE.BufferGeometry; gold: THREE.BufferGeometry } {
  const z = -0.455;
  const rod = mergeGeometries([
    new THREE.CylinderGeometry(0.022, 0.022, 0.62, 6).rotateZ(Math.PI / 2).translate(0, 1.5, z),
    new THREE.SphereGeometry(0.04, 6, 4).translate(-0.32, 1.5, z),
    new THREE.SphereGeometry(0.04, 6, 4).translate(0.32, 1.5, z),
    new THREE.BoxGeometry(0.04, 0.08, 0.07).translate(-0.24, 1.5, z - 0.03),
    new THREE.BoxGeometry(0.04, 0.08, 0.07).translate(0.24, 1.5, z - 0.03),
  ].map((g) => (g.index ? g.toNonIndexed() : g)))!;
  const s = new THREE.Shape();
  s.moveTo(-0.23, 1.47);
  s.lineTo(0.23, 1.47);
  s.lineTo(0.23, 0.66);
  s.lineTo(0, 0.8);
  s.lineTo(-0.23, 0.66);
  s.closePath();
  const cloth = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }).translate(0, 0, z - 0.012);
  const gold = new THREE.BoxGeometry(0.48, 0.05, 0.035).translate(0, 1.43, z + 0.006).toNonIndexed();
  return { rod, cloth: cloth.index ? cloth.toNonIndexed() : cloth, gold };
}

/** Pools of warm light on the floor (baked look: one additive radial gradient, instanced: one draw call, no extra lights). */
function poolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
/** The ember tone of a torch's or brazier's pool (times the mood's fire). */
const FIRE_POOL = new THREE.Color('#8a5a2c');
const CANDLE_COLOR = new THREE.Color(CANDLE_WHITE);

function instanced(geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], cap: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, m, Math.max(1, cap));
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

/** One prop, built once per floor (never in the scene itself): its static meshes are merged into its chunk while it is seen. */
interface PropRec {
  cell: number;
  /** Its middle (units). */
  x: number;
  z: number;
  stat: THREE.Mesh[];
  /** Never-merged parts (flames, soft-baked statues): moved into the chunk group while seen. */
  dyn: THREE.Object3D[];
}

/** FIXLIST S-20: a chunk merges ONLY its seen props (props in unseen blocks floated over the black void: glowcaps, pillars). */
interface Chunk {
  group: THREE.Group | null;
  props: PropRec[];
  shown: number;
  /** Its middle (units): a chunk further off than PROP_REACH is not drawn. */
  x: number;
  z: number;
}

/** FIXLIST S-20: a gate arch, drawn full while its walls stand, as two pillar feet when a wall beside it (or it) is cut low. */
interface GateRec {
  cell: number;
  sides: [number, number];
  x: number;
  z: number;
  full: THREE.Mesh;
  low: THREE.Mesh;
}

interface FireSpot {
  x: number;
  y: number;
  z: number;
  cell: number;
  /** A fire on a wall: which way it throws its light out into the room (missing = south, the wall torches). */
  out?: readonly [number, number];
  /** Candles: warm white and weak, whatever the mood's fire is. */
  candle?: true;
  /** A crystal or a great mushroom: its own colour, no flame. */
  tone?: THREE.Color;
}

/** The flooded room's water lies this high: just under the walking floor, over its sunken tiles. */
const WATER_Y = -0.006;
/** At most this many candle niches light up a floor pool. */
const NICHE_FIRES = 14;
/** How strong a crystal or mushroom lights the floor and the things round it. */
const PIECE_POOL = 0.3;
const PIECE_LIGHT = 0.9;
const PIECE_TONE: Partial<Record<PropLook, THREE.Color>> = { cluster: new THREE.Color('#b55cff'), bigcap: new THREE.Color('#5fd66a') };
/** VARIED RUNS (26 Dec): the mood sits stronger in the floor and the walls than before (moodCalm.ts keeps 0.6 and 0.4). */
const SCENE_FLOOR_KEEP = 0.95;
const SCENE_WALL_KEEP = 0.75;

export class CryptMap3d {
  readonly group = new THREE.Group();
  private readonly floorMat = new THREE.MeshStandardMaterial({ roughness: 1 });
  private readonly calm: CalmFloor;
  private readonly wallMats: THREE.MeshStandardMaterial[];
  /** MOBS + WORLD 22 DEC: the kind of place of every cell, and the layer of the tile / wall textures per instance (cryptTiles3d.ts). */
  private places: RoomCell[] = [];
  private bays: Bay[] = [];
  private readonly layers = new Map<THREE.InstancedMesh, THREE.InstancedBufferAttribute>();
  private readonly bays3d: CryptBays3d;
  private readonly clutter: CryptClutter3d;
  private readonly waterLook: WaterLook;
  private water: THREE.InstancedMesh | null = null;
  private waterAt: Cell[] = [];
  private floor = instanced(tileGeo, this.floorMat, 1);
  private walls = instanced(blockGeo, new THREE.MeshBasicMaterial(), 1);
  /** RUN 3D-5 #10: cut stubs and front walls (one more draw call). WALLS 17 DEC: the same stone and cap as the full walls, a shade darker
   *  (the old dark cap with pale lips and gold rims read as trays or holes in the room). */
  private readonly lowWallMats: THREE.MeshStandardMaterial[];
  private lowWalls = instanced(blockGeo, new THREE.MeshBasicMaterial(), 1);
  /** WALLS 17 DEC round 2: free-standing pillars, full and cut to a stump (two draw calls each: sides, tops). */
  private pillarSet = new Set<number>();
  private pillars = instanced(pillarGeo, new THREE.MeshBasicMaterial(), 1);
  private stumps = instanced(stumpGeo, new THREE.MeshBasicMaterial(), 1);
  /** FIXLIST S-11: wall banners (rod, cloth, gold), shown only while their wall stands at full height. */
  private readonly bannerGeos = wallBannerGeos();
  private readonly bannerMeshes: THREE.InstancedMesh[];
  private wallBanners: { c: number; r: number; navy: boolean }[] = [];
  /** Wall blocks drawn LOW now (row-major index): their torches and banners are not drawn (they hung in mid air, FIXLIST S-11). */
  private lowCells = new Set<number>();
  private readonly brackets = instanced(bracketGeo, new THREE.MeshStandardMaterial({ color: hex('dusk'), roughness: 0.6, metalness: 0.4 }), 64);
  private readonly flames = cryptFlames();
  private readonly poolMat = new THREE.MeshBasicMaterial({ map: poolTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  private pools = instanced(poolGeo, this.poolMat, 1);
  private readonly lights: THREE.PointLight[] = [];
  private readonly floorsAt: Cell[] = [];
  private wallsAt: Cell[] = [];
  private torches: Cell[] = [];
  private fires: FireSpot[] = [];
  private chunks: Chunk[] = [];
  private gates: GateRec[] = [];
  private readonly gateGroup = new THREE.Group();
  private readonly stairs = new THREE.Group();
  private readonly chests = new Map<number, { root: THREE.Group; lid: THREE.Object3D; open: number; cell: number }>();
  private cols = 1;
  private key = '';
  private cutKey = '';
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly tint = new THREE.Color();
  /** A soft cool fill on the camera side of the avatar (its face and back never go near-black, RUN 3D-3 #6). */
  private readonly fill = new THREE.PointLight('#c0cbdc', 0, 2.8, 1.6);
  /** The exit's own cold glow (on while the stairs are seen). */
  private readonly stairLight = new THREE.PointLight('#2ce8f5', 0, 4, 1.5);
  private stairBeam: THREE.MeshBasicMaterial | null = null;
  private g = { x: 0, z: 1 };
  /** RT1 CRYPT NOT A VOID: the fade toward the fog around the avatar (ground + ghost rock share it), the ground, the dim rock. */
  private readonly fade = fadeUniforms();
  private readonly ground: CryptGround3d;
  private readonly pit: CryptPit3d;
  private keep = { floor: MOOD_FLOOR_KEEP, wall: MOOD_WALL_KEEP };
  private scene: MoodSceneData | undefined;
  private readonly ghostMat: THREE.MeshLambertMaterial;
  private ghosts = instanced(wallGeo, new THREE.MeshBasicMaterial(), 1);
  private ghostAt: number[] = [];
  /** WT1: still seep-water puddles on seen floor cells (cryptPuddles3d.ts, the shared water look; 1 draw call). */
  private readonly puddles = new CryptPuddles3d(this.group);
  /** RT2 DARK FLOOR (cryptLook.ts): floor and walls sink into the fog around you (off on a plain floor: max 0, uniforms only). */
  private readonly dim = fadeUniforms(CRYPT_LOOK.dim.near, CRYPT_LOOK.dim.far, CRYPT_LOOK.dim.max);
  private look: Readonly<CryptLook> = CRYPT_LOOK;
  /** RT4 FLOOR MOODS (cryptMood.ts): this floor's mood (floor tint, fire colour, flame tint, prop swaps, scatter decor). */
  private mood: FloorMood | null = null;
  private readonly poolWall = new THREE.Color();
  private readonly poolFloor = new THREE.Color();
  private readonly fireLight = new THREE.Color();
  private readonly flameTint = new THREE.Color(1, 1, 1);
  private readonly glows: { m: THREE.MeshStandardMaterial; base: number }[] = [];
  /** LF18: lit wall tops, the lantern circle, chains, sconces and cobwebs (cryptDressing3d.ts, 6 draw calls). */
  private readonly dressing: CryptDressing3d;
  /** BIG-CRYPT-1 19 Dec: this floor's mood dressing (banner cloths read it in the wall pass). */
  private moodDress: MoodDressing = moodDressing({});

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    // MOBS + WORLD 22 DEC: the wall faces come from the layered textures (cryptTiles3d.ts), at world scale on walls and stubs alike.
    const face = cryptStoneFace();
    const side = new THREE.MeshStandardMaterial({ roughness: 1 });
    this.ground = new CryptGround3d(this.group, this.fade);
    this.pit = new CryptPit3d(this.group, face, this.fade);
    // RT1: the dim rock is ONE plain material (one draw call, no glowing caps): the wall's own stone, darker, fading into the fog.
    this.ghostMat = new THREE.MeshLambertMaterial({ map: face, color: '#6d6878' });
    fadeToFog(this.ghostMat, this.fade);
    worldScaleSides(this.ghostMat, 'crypt-ghost');
    // RUN 3D-1 #6: the cap lighter than the sides (top-lit) so walls and floor read apart. WALLS 17 DEC: one seamless matte flagstone
    // cap (the old per-cell pale rim + glow made every wall top its own glowing tile); low walls share it, a shade darker.
    const capMap = cryptCapTexture();
    const top = new THREE.MeshStandardMaterial({ map: capMap, emissiveMap: capMap, emissive: '#ffffff', emissiveIntensity: 0.1, roughness: 1 });
    this.wallMats = [side, top];
    const lowTop = new THREE.MeshStandardMaterial({ map: capMap, emissiveMap: capMap, emissive: '#ffffff', emissiveIntensity: 0.08, color: '#e6e2e8', roughness: 1 });
    this.lowWallMats = [side, lowTop];
    const cloth = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 });
    this.bannerMeshes = [
      instanced(this.bannerGeos.rod, new THREE.MeshStandardMaterial({ color: hex('dusk'), roughness: 0.6, metalness: 0.4 }), 16),
      instanced(this.bannerGeos.cloth, cloth, 16),
      instanced(this.bannerGeos.gold, new THREE.MeshStandardMaterial({ color: hex('gold'), roughness: 0.4, metalness: 0.45, emissive: hex('gold'), emissiveIntensity: 0.15 }), 16),
    ];
    this.group.add(...this.bannerMeshes);
    this.stairBeam = buildStairs(this.stairs);
    this.stairLight.position.set(0, 0.9, 0);
    this.stairs.add(this.stairLight);
    this.pools.renderOrder = 1;
    this.group.add(this.brackets, this.flames, this.stairs, this.fill, this.gateGroup);
    for (let i = 0; i < FIRE_LIGHTS; i++) {
      const l = new THREE.PointLight(hex('orange'), 0, 4.2, 1.6);
      this.lights.push(l);
      this.group.add(l);
    }
    for (const m of new Set([this.floorMat, ...this.wallMats, ...this.lowWallMats])) fadeToFog(m, this.dim);
    layered(side, wallTiles(), true);
    layered(this.floorMat, floorTiles(), false);
    this.calm = calmFloor(this.floorMat);
    this.bays3d = new CryptBays3d(this.group, this.dim);
    this.clutter = new CryptClutter3d(this.group, this.dim);
    this.waterLook = createWaterLook(
      { key: 'crypt-pool', vDecl: 'attribute float aShore;\nvarying float vShore;', vBody: 'vShore = aShore;', fDecl: 'varying float vShore;', fBody: 'wShore = 2.0;\n    wDeep = 0.35;' },
      { tone: 'crypt' },
    );
    for (const m of [top, lowTop]) this.glows.push({ m, base: m.emissiveIntensity });
    this.dressing = new CryptDressing3d(this.group, this.dim);
  }

  /** The floor's light (a plain one, or the dark twist's): draws only, no material is rebuilt. */
  private setLook(look: Readonly<CryptLook>): void {
    this.look = look;
    this.dim.uRtNear.value = look.dim.near;
    this.dim.uRtFar.value = look.dim.far;
    this.dim.uRtMax.value = look.dim.max;
    this.fade.uRtNear.value = look.ground.near;
    this.fade.uRtFar.value = look.ground.far;
    for (const g of this.glows) g.m.emissiveIntensity = g.base * look.glow;
  }

  /** A new floor (enter, deeper): instance meshes sized to it, props merged per chunk, stairs and chests placed. */
  setFloor(run: DungeonRun): void {
    const m = run.map;
    this.setLook(cryptLook(run));
    // RT4: the floor's mood (look only): fire light and pool colour, flame tint, more or fewer puddles, swapped and scattered props.
    const mood = moodOf(run);
    this.mood = mood;
    const plain = mood.id === 'old_crypt';
    const fire = new THREE.Color(FIRE_WHITE).lerp(new THREE.Color(mood.fire), MOOD_FIRE_KEEP);
    this.poolWall.copy(fire).multiply(FIRE_POOL).multiplyScalar(0.42);
    this.poolFloor.copy(fire).multiply(FIRE_POOL).multiplyScalar(0.36);
    this.flameTint.setRGB(mood.flame[0], mood.flame[1], mood.flame[2]);
    this.fireLight.copy(fire);
    const start = { c: Math.floor(run.player.x / 32), r: Math.floor(run.player.y / 32) };
    this.cols = m.cols;
    this.group.remove(this.floor, this.walls, this.lowWalls, this.ghosts, this.pillars, this.stumps);
    this.ghosts.dispose();
    for (const mesh of [this.floor, this.walls, this.lowWalls, this.pillars, this.stumps]) {
      if (this.layers.has(mesh)) mesh.geometry.dispose(); // its own copy (layerAttr)
      mesh.dispose();
    }
    this.layers.clear();
    this.scene = run.varied ? mood.scene : undefined;
    this.keep = run.varied ? { floor: SCENE_FLOOR_KEEP, wall: SCENE_WALL_KEEP } : { floor: MOOD_FLOOR_KEEP, wall: MOOD_WALL_KEEP };
    // The candle floor: the far end sinks into the dark, the ground round you never does.
    if (this.scene?.dim && !this.look.dark) {
      this.dim.uRtNear.value = 4.5;
      this.dim.uRtFar.value = 10;
      this.dim.uRtMax.value = this.scene.dim;
    }
    this.places = roomCells(m, this.scene);
    this.puddles.setFloor(m, start, mood.puddles, (cell) => PUDDLE_ROOMS.has(this.places[cell]!.kind));
    this.ground.setFloor(m.cols, m.rows, pitCells(m));
    this.pit.setFloor(m, this.scene?.pit ?? 'dark', mood.fog);
    this.ghostAt = [];
    this.floorsAt.length = 0;
    this.floorsAt.push(...floorCells(m), ...propFloorCells(m));
    this.wallsAt = wallCells(m);
    this.floor = this.tiled(tileGeo, this.floorMat, this.floorsAt.length);
    this.walls = this.tiled(blockGeo, this.wallMats, this.wallsAt.length);
    this.lowWalls = this.tiled(blockGeo, this.lowWallMats, this.wallsAt.length);
    this.ghosts = instanced(wallGeo, this.ghostMat, m.cols * m.rows);
    this.pillarSet = pillarCells(m);
    this.pillars = this.tiled(pillarGeo, this.wallMats, this.pillarSet.size);
    this.stumps = this.tiled(stumpGeo, this.wallMats, this.pillarSet.size);
    this.group.add(this.floor, this.walls, this.lowWalls, this.ghosts, this.pillars, this.stumps);
    this.lowCells = new Set();
    this.wallBanners = [];
    this.torches = torchCells(m);
    this.fires = this.torches.map((t) => ({ x: t.c + 0.5, y: 1.25, z: t.r + 1.02, cell: (t.r + 1) * m.cols + t.c }));
    for (const ch of this.chunks) this.dropChunk(ch);
    this.chunks = [];
    this.gateGroup.clear();
    this.gates = [];
    const byChunk = new Map<string, Chunk>();
    const scatter: DecorProp[] = moodScatter(m, mood, start).map((s, i) => ({ id: -1 - i, kind: s.look, c: s.c, r: s.r, solid: false }));
    for (const d of [...(m.decor ?? []), ...scatter]) {
      const look = moodPropLook(mood, propLook(d.kind)) as PropLook;
      // FIXLIST S-11: a banner with a wall to the north hangs ON that wall (instanced, dropped with the wall when it is cut away).
      if (look === 'banner' && wallNorth(m, d.c, d.r) && this.wallBanners.length < 16) {
        this.wallBanners.push({ c: d.c, r: d.r, navy: cellHash(d.c, d.r, 1) % 2 === 0 });
        continue;
      }
      if (look === 'gate') {
        // FIXLIST S-20: gates are drawn apart (full or low with their walls, see refresh); one soft mesh each, shared geometry.
        const across = gateAcrossX(m, d);
        const full = gateMesh(false);
        const low = gateMesh(true);
        for (const mesh of [full, low]) {
          mesh.position.set(d.c + 0.5, 0, d.r + 0.5);
          if (!across) mesh.rotation.y = Math.PI / 2;
          mesh.visible = false;
          mesh.castShadow = mesh.receiveShadow = false;
          this.gateGroup.add(mesh);
        }
        const sides: [number, number] = across ? [d.r * m.cols + d.c - 1, d.r * m.cols + d.c + 1] : [(d.r - 1) * m.cols + d.c, (d.r + 1) * m.cols + d.c];
        this.gates.push({ cell: d.r * m.cols + d.c, sides, x: d.c + 0.5, z: d.r + 0.5, full, low });
        continue;
      }
      const k =`${Math.floor(d.c / CHUNK)},${Math.floor(d.r / CHUNK)}`;
      let ch = byChunk.get(k);
      if (!ch) byChunk.set(k, (ch = { group: null, props: [], shown: 0, x: (Math.floor(d.c / CHUNK) + 0.5) * CHUNK, z: (Math.floor(d.r / CHUNK) + 0.5) * CHUNK }));
      const g = new THREE.Group();
      g.position.set(d.c + 0.5, 0, d.r + 0.5);
      // Small turns for loose decor; wall pieces keep their line (gates are drawn apart, above).
      if (look !== 'door' && look !== 'shelf' && look !== 'web') g.rotation.y = ((cellHash(d.c, d.r, 3) % 8) / 8) * Math.PI * 2;
      const fires: Fire[] = buildProp(g, look, cellHash(d.c, d.r, 1));
      g.updateMatrixWorld(true);
      const stat = staticMeshes(g);
      for (const o of stat) o.castShadow = o.receiveShadow = false;
      const keep = new Set<THREE.Object3D>(stat);
      const dyn: THREE.Object3D[] = [];
      g.traverse((o) => {
        if (o !== g && o.userData.dynamic && !dyn.some((p) => isUnder(o, p))) dyn.push(o);
      });
      for (const o of dyn) o.traverse((x) => keep.delete(x));
      ch.props.push({ cell: d.r * m.cols + d.c, x: d.c + 0.5, z: d.r + 0.5, stat: [...keep] as THREE.Mesh[], dyn });
      // One soft light for a whole candlestick (its three flames each threw their own).
      const tone = PIECE_TONE[look];
      if (tone) this.fires.push({ x: d.c + 0.5, y: 0.9, z: d.r + 0.5, cell: d.r * m.cols + d.c, out: [0, 0], tone });
      else if (look === 'candles') this.fires.push({ x: d.c + 0.5, y: 1.3, z: d.r + 0.5, cell: d.r * m.cols + d.c, out: [0, 0], candle: true });
      else if (propBurns(look)) {
        for (const f of fires) {
          const p = g.localToWorld(new THREE.Vector3(f.x, f.y, f.z));
          this.fires.push({ x: p.x, y: p.y + 0.15, z: p.z, cell: d.r * m.cols + d.c });
        }
      }
    }
    this.chunks.push(...byChunk.values());
    // LF18: chains, sconces and webs keep off torch and banner walls; the wall-top rim burns in the floor's fire colour.
    const busy = new Set([...this.torches.map((t) => t.r * m.cols + t.c), ...this.wallBanners.map((b) => (b.r - 1) * m.cols + b.c)]);
    // BIG-CRYPT-1 19 Dec: the mood's own wall dressing (how many chains / sconces / webs, web and flame colours, banner cloths).
    this.moodDress = moodDressing(mood);
    this.bays = wallBays(m, this.places, busy);
    this.bays3d.setFloor(this.bays);
    let niches = 0;
    for (const b of this.bays) {
      if (!b.piece) continue;
      busy.add(b.r * m.cols + b.c); // chains, sconces and webs keep off a dressed wall
      if (b.piece !== 'candles' || niches >= NICHE_FIRES) continue;
      niches++;
      const [dc, dr] = SIDES[b.side]!;
      this.fires.push({ x: b.c + 0.5 + dc * 0.62, y: 1.15, z: b.r + 0.5 + dr * 0.62, cell: (b.r + dr) * m.cols + b.c + dc, out: [dc, dr], candle: true });
    }
    this.setClutter(run, start);
    this.setWater(m);
    this.dressing.setFloor(m, busy, plain ? hex('gold') : mood.fire, this.look.torchReach, this.look.dark, this.moodDress);
    this.group.remove(this.pools);
    this.pools.dispose();
    this.pools = instanced(poolGeo, this.poolMat, this.fires.length + 1);
    this.pools.renderOrder = 1;
    this.group.add(this.pools);
    this.stairs.position.set(m.exit.c + 0.5, 0, m.exit.r + 0.5);
    this.stairs.visible = false;
    for (const c of this.chests.values()) this.group.remove(c.root);
    this.chests.clear();
    for (const c of run.chests) {
      const root = buildChest(c.kind);
      root.position.set(c.x / 32, 0, c.y / 32);
      root.rotation.y = ((cellHash(c.id, 7) % 4) - 1.5) * 0.15;
      this.group.add(root);
      this.chests.set(c.id, { root, lid: root.getObjectByName('lid')!, open: c.opened ? 1 : 0, cell: Math.floor(c.y / 32) * m.cols + Math.floor(c.x / 32) });
    }
    this.key = '';
    this.cutKey = '';
  }

  /** An instanced mesh whose material shows one texture layer per instance. */
  private tiled(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], cap: number): THREE.InstancedMesh {
    const l = layerAttr(geo, cap);
    const mesh = instanced(l.geo, mat, cap);
    this.layers.set(mesh, l.layer);
    return mesh;
  }

  /** The breakable scenery keeps off everything that means something: decor, chests, loot breakables, the stairs, the way in. */
  private setClutter(run: DungeonRun, start: { c: number; r: number }): void {
    const m = run.map;
    const skip = new Set<number>();
    const add = (c: number, r: number, grow = 0): void => {
      for (let dr = -grow; dr <= grow; dr++) for (let dc = -grow; dc <= grow; dc++) skip.add((r + dr) * m.cols + c + dc);
    };
    for (const d of m.decor ?? []) add(d.c, d.r);
    for (const c of run.chests) add(Math.floor(c.x / 32), Math.floor(c.y / 32), 1);
    for (const b of run.smash?.items ?? []) add(Math.floor(b.x / 32), Math.floor(b.y / 32));
    add(m.exit.c, m.exit.r, 1);
    add(start.c, start.r, 1);
    this.clutter.setFloor(clutterSpots(m, this.places, skip));
  }

  /** What you walk or swing into breaks (cryptClutter3d.ts); the caller plays the burst. */
  breakClutter(at: { x: number; z: number }, swing: { x: number; z: number } | null, seen: ReadonlySet<number>): ClutterBreak[] {
    return this.clutter.hit(at, swing, seen);
  }

  private setWater(m: DungeonRun['map']): void {
    if (this.water) {
      this.group.remove(this.water);
      this.water.geometry.dispose();
      this.water.dispose();
      this.water = null;
    }
    this.waterAt = waterCells(m, this.places);
    if (this.waterAt.length === 0) return;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    geo.setAttribute('aShore', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1));
    this.water = tagWater(instanced(geo, this.waterLook.material, this.waterAt.length));
    this.water.name = 'crypt-pool';
    this.water.renderOrder = 1;
    this.group.add(this.water);
  }

  /** A chest opened: its lid swings up (the loot pop is drawn by the caller). */
  openChest(id: number): void {
    const c = this.chests.get(id);
    if (c && c.open === 0) c.open = 0.001;
  }

  /** A mimic woke: the chest leaves (the enemy view takes its place). */
  removeChest(id: number): void {
    const c = this.chests.get(id);
    if (c) this.group.remove(c.root);
    this.chests.delete(id);
  }

  /** Chest positions (units) for picking and the loot pop. */
  chestAt(id: number): THREE.Vector3 | null {
    return this.chests.get(id)?.root.position ?? null;
  }

  /** Rebuilds the instances when the seen set grows or the avatar moves a half block (the cut-away). */
  refresh(run: DungeonRun, seen: ReadonlySet<number>, avatar: { x: number; z: number }, g: { x: number; z: number }): void {
    this.g = g;
    const key = `${run.map.n}|${seen.size}`;
    const cutKey = `${key}|${Math.floor(avatar.x * 2)},${Math.floor(avatar.z * 2)},${g.x.toFixed(2)},${g.z.toFixed(2)}`;
    if (key !== this.key) {
      this.key = key;
      let n = 0;
      const tiles = this.layers.get(this.floor)!;
      for (const f of this.floorsAt) {
        if (!seen.has(f.r * this.cols + f.c)) continue;
        // MOBS + WORLD 22 DEC: the tile belongs to the kind of room (cryptRooms.floorTile); worn stones lie a little lower.
        const tile = floorTile(run.map, this.places, f.c, f.r, this.scene);
        tiles.setX(n, tile.layer);
        this.m.makeTranslation(f.c + 0.5, -tile.sink, f.r + 0.5);
        this.floor.setMatrixAt(n, this.m);
        const h = 0.92 + (cellHash(f.c, f.r, 2) % 5) * 0.03;
        const ft = calmTint(this.mood?.floorTint ?? [1, 1, 1], this.keep.floor);
        // WALLS 17 DEC round 2: a contact shadow at the foot of walls and pillars (walls and floor read apart, blocks sit ON the floor).
        const bl = run.map.blocks;
        let sides = 0;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const k = (f.r + dr) * this.cols + f.c + dc;
          if (f.c + dc >= 0 && f.c + dc < this.cols && bl[k] !== undefined && bl[k] !== 'floor' && !isPit(run.map, f.c + dc, f.r + dr)) sides++;
        }
        const ao = h * (1 - Math.min(2, sides) * FOOT_SHADE);
        this.floor.setColorAt(n, this.tint.setRGB(ao * ft[0], ao * ft[1], ao * ft[2]));
        n++;
      }
      this.floor.count = n;
      this.floor.instanceMatrix.needsUpdate = true;
      tiles.needsUpdate = true;
      if (this.water) {
        let wn = 0;
        for (const w of this.waterAt) if (seen.has(w.r * this.cols + w.c)) this.water.setMatrixAt(wn++, this.m.makeTranslation(w.c + 0.5, WATER_Y, w.r + 0.5));
        this.water.count = wn;
        this.water.instanceMatrix.needsUpdate = true;
      }
      if (this.floor.instanceColor) this.floor.instanceColor.needsUpdate = true;
      // Light pools: one soft warm disc on the floor at every seen fire (wall torches throw theirs out into the room), plus the cold exit glow.
      let pn = 0;
      for (const f of this.fires) {
        if (!seen.has(f.cell) || pn >= this.fires.length) continue;
        const wall = f.y > 1.1;
        const r = (f.out ? 2.2 : wall ? 3 : 2.6) * this.look.pool; // 24 Dec: warm only near its own flame (was 3 / 4.2 / 3.4)
        this.m.compose(this.v.set(f.x + (f.out?.[0] ?? 0) * 0.45, 0.075, f.z + (wall ? (f.out ? f.out[1] * 0.45 : 0.55) : 0)), this.q, this.s.set(r, 1, r));
        this.pools.setMatrixAt(pn, this.m);
        this.pools.setColorAt(pn++, (f.tone ? this.tint.copy(f.tone).multiplyScalar(PIECE_POOL) : f.candle ? this.tint.copy(CANDLE_COLOR).multiplyScalar(CANDLE_POOL) : this.tint.copy(wall ? this.poolWall : this.poolFloor)).multiplyScalar(this.look.pool));
      }
      this.pools.count = pn;
      this.pools.instanceMatrix.needsUpdate = true;
      if (this.pools.instanceColor) this.pools.instanceColor.needsUpdate = true;
      for (const ch of this.chunks) this.showChunk(ch, seen);
      this.stairs.visible = seen.has(run.map.exit.r * this.cols + run.map.exit.c);
      for (const c of this.chests.values()) c.root.visible = seen.has(c.cell);
      // RT1: the rock past the drawn walls (ring CRYPT_GHOST_RING) as dim silhouettes; unseen floor is never drawn.
      const cols = this.cols;
      const drawn = new Set<number>();
      for (const w of this.wallsAt) {
        let near = false;
        for (let dr = -1; dr <= 1 && !near; dr++) for (let dc = -1; dc <= 1 && !near; dc++) if (seen.has((w.r + dr) * cols + w.c + dc)) near = true;
        if (near) drawn.add(w.r * cols + w.c);
      }
      this.ghostAt = ghostCells(run.map, seen, drawn);
      this.puddles.refresh(seen, cols);
    }
    if (cutKey !== this.cutKey) {
      this.cutKey = cutKey;
      let n = 0;
      let low = 0;
      const cols = this.cols;
      const raw = new Map<number, number>();
      this.lowCells.clear();
      for (const w of this.wallsAt) {
        let near = false;
        for (let dr = -1; dr <= 1 && !near; dr++) for (let dc = -1; dc <= 1 && !near; dc++) if (seen.has((w.r + dr) * cols + w.c + dc)) near = true;
        if (!near || Math.hypot(w.c + 0.5 - avatar.x, w.r + 0.5 - avatar.z) > WALL_REACH) continue;
        const cut = wallCut(w.c + 0.5, w.r + 0.5, avatar.x, avatar.z, g);
        const h = cut ? CRYPT_WALL_STUB : frontWall(run.map, w.c, w.r, g) ? CRYPT_WALL_FRONT : CRYPT_WALL_H + (cellHash(w.c, w.r, 4) % 3) * 0.04;
        raw.set(w.r * cols + w.c, h);
      }
      // FIXLIST CX-9: a low run broken by one or two full blocks drops low as one piece (one continuous cap per run).
      const heights = evenLowRuns(raw, cols);
      const wt = calmTint(this.mood?.floorTint ?? [1, 1, 1], this.keep.wall);
      let pn = 0;
      let sn = 0;
      for (const [k, h] of heights) {
        const c = k % cols;
        const r = (k - c) / cols;
        if (this.pillarSet.has(k)) {
          // A lone pillar: a column at full height, a solid stump when cut or low (never a flat tile); hashed quarter turn.
          const stump = lowWall(h);
          if (stump) this.lowCells.add(k);
          this.q.setFromAxisAngle(this.v.set(0, 1, 0), (cellHash(c, r, 8) % 4) * (Math.PI / 2));
          this.m.compose(this.v.set(c + 0.5, 0, r + 0.5), this.q, this.s.set(1, stump ? PILLAR_STUMP_H : h, 1));
          this.q.identity();
          const mesh = stump ? this.stumps : this.pillars;
          const i = stump ? sn++ : pn++;
          mesh.setMatrixAt(i, this.m);
          this.layers.get(mesh)!.setX(i, wallLayer(this.places[k]!.kind, c, r));
          const ps = 1.05 + (cellHash(c, r, 6) % 3) * 0.04;
          mesh.setColorAt(i, this.tint.setRGB(ps * wt[0], ps * wt[1], ps * wt[2]));
          continue;
        }
        this.m.compose(this.v.set(c + 0.5, 0, r + 0.5), this.q, this.s.set(1, h, 1));
        const isLow = lowWall(h);
        if (isLow) this.lowCells.add(k);
        const mesh = isLow ? this.lowWalls : this.walls;
        const i = mesh === this.walls ? n++ : low++;
        mesh.setMatrixAt(i, this.m);
        this.layers.get(mesh)!.setX(i, wallLayer(this.places[k]!.kind, c, r));
        // CX-9: low walls share ONE shade (the per-block shade made every cap its own slab); full walls keep their stone variety.
        const ws = isLow ? 0.92 : 0.85 + (cellHash(c, r, 6) % 4) * 0.05;
        mesh.setColorAt(i, this.tint.setRGB(ws * wt[0], ws * wt[1], ws * wt[2]));
      }
      this.walls.count = n;
      this.lowWalls.count = low;
      this.pillars.count = pn;
      this.stumps.count = sn;
      for (const mesh of [this.walls, this.lowWalls, this.pillars, this.stumps]) this.layers.get(mesh)!.needsUpdate = true;
      for (const ch of this.chunks) if (ch.group) ch.group.visible = Math.hypot(ch.x - avatar.x, ch.z - avatar.z) < PROP_REACH;
      this.bays3d.layout(seen, cols, (k) => heights.has(k) && !this.lowCells.has(k), avatar, g, wt);
      // WALLS 17 DEC: the pale S-2 lips are gone: low walls are the same chunky stone as the full ones, their chamfer marks the edge.
      const solid = new Set(propFloorCells(run.map).map((p) => p.r * cols + p.c));
      // Pillars carry no rims, chains, sconces or webs (they hung off a square face that a round column does not have).
      this.dressing.layout(run.map, heights, new Set([...this.lowCells, ...this.pillarSet]), seen, solid);
      // RT1: dim rock: behind and beside you a dim step above the walls (GHOST_H); on the camera side none at all (two rows of dark low
      // tops read as a black slab again: the rubble ground shows there instead).
      let gn = 0;
      for (const k of this.ghostAt) {
        const c = k % cols;
        const r = (k - c) / cols;
        const x = c + 0.5;
        const z = r + 0.5;
        if ((x - avatar.x) * g.x + (z - avatar.z) * g.z > 0.2) continue;
        const h = GHOST_H + (cellHash(c, r, 4) % 3) * 0.05;
        this.m.compose(this.v.set(x, 0, z), this.q, this.s.set(1, h, 1));
        this.ghosts.setMatrixAt(gn, this.m);
        const gt = calmTint(this.mood?.floorTint ?? [1, 1, 1], this.keep.wall);
        const gs = 0.8 + (cellHash(c, r, 6) % 4) * 0.06;
        this.ghosts.setColorAt(gn++, this.tint.setRGB(gs * gt[0], gs * gt[1], gs * gt[2]));
      }
      this.ghosts.count = gn;
      for (const mesh of [this.walls, this.lowWalls, this.ghosts, this.pillars, this.stumps]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      // FIXLIST S-11: torch brackets and wall banners only on walls standing at full height (on a cut wall they hung in mid air,
      // through the avatar's head).
      let t = 0;
      for (const c of this.torches) {
        if (!seen.has((c.r + 1) * cols + c.c) || this.lowCells.has(c.r * cols + c.c) || t >= 64) continue;
        // A torch on a pillar sits on the column's face (radius 0.3, not the block's 0.5).
        this.m.makeTranslation(c.c + 0.5, 0.95, c.r + 1.04 - (this.pillarSet.has(c.r * cols + c.c) ? 0.2 : 0));
        this.brackets.setMatrixAt(t++, this.m);
      }
      this.brackets.count = t;
      this.brackets.instanceMatrix.needsUpdate = true;
      let b = 0;
      const [rodM, clothM, goldM] = this.bannerMeshes as [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh];
      for (const wb of this.wallBanners) {
        const wall = (wb.r - 1) * cols + wb.c;
        if (!seen.has(wb.r * cols + wb.c) || this.lowCells.has(wall) || this.pillarSet.has(wall) || !heights.has(wall)) continue;
        this.m.makeTranslation(wb.c + 0.5, 0, wb.r + 0.5);
        for (const mesh of this.bannerMeshes) mesh.setMatrixAt(b, this.m);
        clothM.setColorAt(b, this.tint.set(paletteHex(this.moodDress.banners[wb.navy ? 0 : 1], wb.navy ? 'navy' : 'crimson')));
        b++;
      }
      for (const mesh of [rodM, clothM, goldM]) {
        mesh.count = b;
        mesh.visible = b > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      // FIXLIST S-20: a gate stands full only while both walls beside it do; with a wall cut or low (or the gate itself in the
      // cut-away) it drops to its pillar feet, so it never towers alone as a doorframe to nowhere or hides the avatar.
      for (const gt of this.gates) {
        const on = seen.has(gt.cell);
        const low = gt.sides.some((k) => this.lowCells.has(k)) || wallCut(gt.x, gt.z, avatar.x, avatar.z, g);
        gt.full.visible = on && !low;
        gt.low.visible = on && low;
      }
    }
  }

  /** FIXLIST S-20: (re)merges a chunk from its SEEN props only, when that number changed (the seen set only grows on a floor). */
  private showChunk(ch: Chunk, seen: ReadonlySet<number>): void {
    const on = ch.props.filter((p) => seen.has(p.cell));
    if (on.length === ch.shown) return;
    ch.shown = on.length;
    const into = new THREE.Group();
    this.group.add(into);
    into.updateMatrixWorld(true);
    mergeInto(on.flatMap((p) => p.stat), into);
    // C2: the crypt's props use their own copy of each material: one in the way of a fight sinks into the floor (propFade3d.ts); one with a flame stays.
    const at = on.map((p) => ({ x: p.x, z: p.z, stay: p.dyn.length > 0 }));
    for (const o of into.children) {
      if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) continue;
      markProps(o.geometry, at);
      o.material = fadeTwin(o.material);
    }
    for (const p of on) for (const o of p.dyn) into.attach(o);
    this.dropChunk(ch);
    ch.group = into;
  }

  /** Removes a chunk's merged group (its merged geometries are its own; flames and statues are kept for the next merge). */
  private dropChunk(ch: Chunk): void {
    const old = ch.group;
    if (!old) return;
    const dyn = new Set(ch.props.flatMap((p) => p.dyn));
    for (const o of old.children) if (o instanceof THREE.Mesh && !dyn.has(o)) o.geometry.dispose();
    old.removeFromParent();
    ch.group = null;
  }

  /** 24 Dec: 0..1 a fight is on: the floor round you calms down (calmFloor3d.ts). */
  setCalm(k: number): void {
    this.calm.uCalm.value = k;
  }

  /** Per frame: flames flicker, the warm light pool follows the nearest seen fires, chest lids swing. */
  update(dtS: number, t: number, seen: ReadonlySet<number>, avatar: { x: number; z: number }): void {
    this.puddles.update(t, reducedMotion());
    this.waterLook.setCalm(reducedMotion());
    this.waterLook.update(t);
    this.clutter.refresh(seen, avatar);
    let n = 0;
    for (let i = 0; i < this.torches.length && n < 64; i++) {
      const c = this.torches[i]!;
      if (!seen.has((c.r + 1) * this.cols + c.c) || this.lowCells.has(c.r * this.cols + c.c)) continue;
      const k = 0.85 + Math.sin(t * 11 + i * 1.7) * 0.1 + Math.sin(t * 23 + i) * 0.05;
      const low = this.look.flame;
      this.m.compose(this.v.set(c.c + 0.5, 1.29, c.r + 1.04 - (this.pillarSet.has(c.r * this.cols + c.c) ? 0.2 : 0)), this.q, this.s.set(0.4 + 0.6 * low, k * low, 0.4 + 0.6 * low));
      this.flames.setColorAt(n, this.flameTint);
      this.flames.setMatrixAt(n++, this.m);
    }
    this.flames.count = n;
    this.flames.instanceMatrix.needsUpdate = true;
    if (this.flames.instanceColor) this.flames.instanceColor.needsUpdate = true;
    const near = this.fires.filter((f) => seen.has(f.cell)).sort((a, b) => Math.hypot(a.x - avatar.x, a.z - avatar.z) - Math.hypot(b.x - avatar.x, b.z - avatar.z));
    this.lights.forEach((l, i) => {
      const f = near[i];
      if (!f || Math.hypot(f.x - avatar.x, f.z - avatar.z) > 12) {
        l.intensity = 0;
        return;
      }
      l.position.set(f.x, f.y + 0.2, f.z);
      l.color.copy(f.tone ?? (f.candle ? CANDLE_COLOR : this.fireLight));
      l.intensity = (f.tone ? PIECE_LIGHT : f.candle ? CANDLE_LIGHT : 1) * 2.6 * this.look.fireLight * (0.88 + Math.sin(t * 9 + i * 2) * 0.08 + Math.sin(t * 21 + i) * 0.04);
    });
    this.dressing.update(t, avatar, near);
    this.fade.uRtCenter.value.set(avatar.x, avatar.z);
    this.dim.uRtCenter.value.set(avatar.x, avatar.z);
    this.fill.position.set(avatar.x + this.g.x * 1.1, 1.5, avatar.z + this.g.z * 1.1);
    this.fill.intensity = 1.1 * (this.look.dark ? 0.7 : 1);
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    this.stairLight.intensity = this.stairs.visible ? 1.6 + pulse * 0.8 : 0;
    if (this.stairBeam) this.stairBeam.opacity = 0.32 + pulse * 0.14;
    for (const c of this.chests.values()) {
      if (c.open > 0 && c.open < 1) c.open = Math.min(1, c.open + dtS * 4);
      c.lid.rotation.x = -c.open * 1.9 * (1 - Math.sin(c.open * Math.PI) * 0.08);
    }
  }
}
