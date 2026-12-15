// 3D crypt floor view: the DungeonMap (shared/src/dungeon) as INSTANCED floor tiles and wall blocks (only walls that touch the floor),
// wall torches (instanced brackets and flames), props and landmarks by look (cryptModels.ts) MERGED per 8 x 8 block chunk, the stairs
// down and the chests (lids open on the 'chest' event). Only seen blocks are drawn (FogMemory.seen); the rest stays black. Walls
// between the avatar and the camera drop to a stub (cryptLayout.wallCut). A small pool of warm point lights goes to the fires nearest
// the avatar (fixed count: no shader recompiles). Draws only: the rules are in shared/.
import * as THREE from 'three';
import { moodPropLook, type DecorProp, type DungeonRun, type FloorMood } from '@pixel-hotel/shared';
import { hex, pixelTexture, reducedMotion } from '../kit.ts';
import { CryptPuddles3d } from './cryptPuddles3d.ts';
import { flameInstanced } from '../fx/flame3d.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeInto, staticMeshes } from '../room/mergeStatic.ts';
import { CRYPT_WALL_FRONT, CRYPT_WALL_H, CRYPT_WALL_STUB, SIDES, capLips, evenLowRuns,ghostCells, cellHash, frontWall, floorCells, gateAcrossX, lowWall, propBurns, propFloorCells, propLook, torchCells, wallCells, wallCut, wallNorth, type Cell, type PropLook } from './cryptLayout.ts';
import { moodOf, moodScatter } from './cryptMood.ts';
import { buildChest, buildProp, buildStairs, gateMesh, type Fire } from './cryptModels.ts';
import { CryptGround3d, fadeToFog, fadeUniforms } from './cryptGround3d.ts';
import { CRYPT_LOOK, cryptLook, type CryptLook } from './cryptLook.ts';
import { CryptDressing3d } from './cryptDressing3d.ts';

/** RT1: dim rock silhouettes stand this tall behind the room (units); on the camera side they stay as low as a front wall. */
const GHOST_H = 1.85;

const FIRE_LIGHTS = 4;

/** True when o is p or inside p. */
function isUnder(o: THREE.Object3D, p: THREE.Object3D): boolean {
  for (let x: THREE.Object3D | null = o; x; x = x.parent) if (x === p) return true;
  return false;
}
const CHUNK = 8;

const tileGeo = new THREE.BoxGeometry(1, 0.06, 1).translate(0, -0.03, 0);
const wallGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const bracketGeo = new THREE.BoxGeometry(0.1, 0.34, 0.12).translate(0, 0.17, 0);
/** The wall torch flames: the chunky layered flame (fx/flame3d.ts), instanced; matrices flicker them, the shader sways them. */
function cryptFlames(): THREE.InstancedMesh {
  const m = flameInstanced(0.15, 64);
  m.count = 0;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  return m;
}

function stoneTexture(base: string, line: string, spot: string, bricks: boolean): THREE.CanvasTexture {
  return pixelTexture(32, (g, rnd) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = spot;
    for (let i = 0; i < 26; i++) g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 2, 1);
    g.fillStyle = line;
    if (bricks) {
      for (let y = 0; y < 32; y += 8) {
        g.fillRect(0, y, 32, 1);
        for (let x = (y / 8) % 2 ? 4 : 12; x < 32; x += 16) g.fillRect(x, y, 1, 8);
      }
    } else {
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
      g.fillRect(0, 16, 16, 1);
      g.fillRect(16, 9, 1, 23);
    }
  });
}

/** RUN 3D-3 #6: the cap of every wall (cut stub, front wall, full wall): dark rubble fill inside a light stone rim, so a cut wall
 *  reads as the top of a wall (like a cut-away), never as a navy table or raised floor. Light from the top-left. */
function wallCapTexture(): THREE.CanvasTexture {
  return pixelTexture(32, (g, rnd) => {
    // A solid pale stone top (clearly lighter than the floor, never a hole), with a light top-left rim and a dark seam at the outer edge.
    g.fillStyle = '#6a7898';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#5a6988';
    for (let i = 0; i < 34; i++) g.fillRect(2 + Math.floor(rnd() * 27), 2 + Math.floor(rnd() * 27), 2 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * 2));
    g.fillStyle = '#7f8eac';
    for (let i = 0; i < 16; i++) g.fillRect(2 + Math.floor(rnd() * 27), 2 + Math.floor(rnd() * 27), 2, 1);
    g.fillStyle = '#4a5578';
    g.fillRect(0, 30, 32, 2);
    g.fillRect(30, 0, 2, 32);
    g.fillStyle = '#c0cbdc';
    g.fillRect(0, 0, 32, 2);
    g.fillRect(0, 0, 2, 32);
  });
}

/**
 * FIXLIST S-2 (was RUN 3D-5 #10): the cap of a LOW wall (a cut stub or a front wall, cryptLayout.lowWall). The old cap was near-black
 * inside a bright rim on EVERY cell, so a row of low walls read as a grid of holes. Now the cap is the wall's own dark masonry seen from
 * above (rough set stones in the wall-side blues, darker than the full wall caps, no rim): neighbouring low walls join into ONE band,
 * and a thin pale stone LIP (a separate instanced strip, capLips) marks only the edge where it steps down to the floor. The texture has
 * no edge of its own, so it tiles seamlessly cell to cell. Light from the top-left.
 */
function lowCapTexture(): THREE.CanvasTexture {
  return pixelTexture(32, (g, rnd) => {
    g.fillStyle = '#2a3150';
    g.fillRect(0, 0, 32, 32);
    // Rough set stones: two courses of offset blocks (mortar = dark seams), each block lit on its top-left edge.
    for (let row = 0; row < 4; row++) {
      const y = row * 8;
      for (let x = row % 2 ? -6 : 0; x < 32; x += 12) {
        g.fillStyle = (row + x) % 3 === 0 ? '#323a5c' : '#2e3656';
        g.fillRect(x + 1, y + 1, 10, 6);
        g.fillStyle = '#3c4670';
        g.fillRect(x + 1, y + 1, 10, 1);
        g.fillRect(x + 1, y + 1, 1, 6);
      }
    }
    g.fillStyle = '#1c1a30';
    for (let row = 0; row < 4; row++) g.fillRect(0, row * 8, 32, 1);
    g.fillStyle = '#262b44';
    for (let i = 0; i < 14; i++) g.fillRect(Math.floor(rnd() * 31), Math.floor(rnd() * 31), 2, 1);
  });
}

/** FIXLIST S-2: the lip strip (unit box, scaled per instance): LIP_W wide on the cap's edge, LIP_H proud of it. */
const LIP_W = 0.07;
const LIP_H = 0.03;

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
  const dia = new THREE.BoxGeometry(0.13, 0.13, 0.02).rotateZ(Math.PI / 4).translate(0, 1.12, z + 0.022);
  const gold = mergeGeometries([new THREE.BoxGeometry(0.48, 0.05, 0.035).translate(0, 1.43, z + 0.006).toNonIndexed(), dia.toNonIndexed()])!;
  return { rod, cloth: cloth.index ? cloth.toNonIndexed() : cloth, gold };
}

/** RUN 3D-3 #6: floor patches (3 x 3 blocks) get one of a few stone tones so big rooms are no longer one sea of slabs. */
const FLOOR_TONES: readonly [number, number, number][] = [
  [1, 1, 1],
  [0.86, 0.92, 1.08],
  [0.94, 1.04, 0.88],
  [1.08, 0.97, 0.92],
  [0.8, 0.82, 0.9],
];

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
  stat: THREE.Mesh[];
  /** Never-merged parts (flames, soft-baked statues): moved into the chunk group while seen. */
  dyn: THREE.Object3D[];
}

/** FIXLIST S-20: a chunk merges ONLY its seen props (props in unseen blocks floated over the black void: glowcaps, pillars). */
interface Chunk {
  group: THREE.Group | null;
  props: PropRec[];
  shown: number;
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
}

export class CryptMap3d {
  readonly group = new THREE.Group();
  private readonly floorMat = new THREE.MeshStandardMaterial({ map: stoneTexture('#2c3350', '#1c1a30', '#3e4870', false), roughness: 1 });
  private readonly wallMats: THREE.MeshStandardMaterial[];
  private floor = instanced(tileGeo, this.floorMat, 1);
  private walls = instanced(wallGeo, new THREE.MeshBasicMaterial(), 1);
  /** RUN 3D-5 #10: cut stubs and front walls (one more draw call), with the dark cut-away cap. */
  private readonly lowWallMats: THREE.MeshStandardMaterial[];
  private lowWalls = instanced(wallGeo, new THREE.MeshBasicMaterial(), 1);
  /** FIXLIST S-2: the pale stone lip on the low caps' step-down edges (one draw call). */
  private readonly lipMat = new THREE.MeshStandardMaterial({ color: '#8b9bb4', emissive: '#8b9bb4', emissiveIntensity: 0.18, roughness: 1 });
  private lips = instanced(wallGeo, this.lipMat, 1);
  /** FIXLIST S-11: wall banners (rod, cloth, gold), shown only while their wall stands at full height. */
  private readonly bannerGeos = wallBannerGeos();
  private readonly bannerMeshes: THREE.InstancedMesh[];
  private wallBanners: { c: number; r: number; navy: boolean }[] = [];
  /** Wall blocks drawn LOW now (row-major index): their torches and banners are not drawn (they hung in mid air, FIXLIST S-11). */
  private lowCells = new Set<number>();
  private readonly brackets = instanced(bracketGeo, new THREE.MeshStandardMaterial({ color: hex('dusk'), roughness: 0.6, metalness: 0.4 }), 64);
  private readonly flames = cryptFlames();
  private readonly poolMat = new THREE.MeshBasicMaterial({ map: poolTexture(), color: '#8a5a2c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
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
  private readonly poolWall = new THREE.Color('#c08040');
  private readonly poolFloor = new THREE.Color('#c07030');
  private readonly flameTint = new THREE.Color(1, 1, 1);
  private readonly glows: { m: THREE.MeshStandardMaterial; base: number }[] = [];
  /** LF18: lit wall tops, the lantern circle, chains, sconces and cobwebs (cryptDressing3d.ts, 6 draw calls). */
  private readonly dressing: CryptDressing3d;

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    const side = new THREE.MeshStandardMaterial({ map: stoneTexture('#323a5c', '#222440', '#445078', true), roughness: 1 });
    this.ground = new CryptGround3d(this.group, this.fade);
    // RT1: the dim rock is ONE plain material (one draw call, no glowing caps): the wall's own brick, darker, fading into the fog.
    this.ghostMat = new THREE.MeshLambertMaterial({ map: stoneTexture('#323a5c', '#222440', '#445078', true), color: '#6a7090' });
    fadeToFog(this.ghostMat, this.fade);
    // RUN 3D-1 #6: walls lighter than the floor and a light cap, so walls, floor and pillar tops read apart (all Endesga blues).
    const capMap = wallCapTexture();
    const top = new THREE.MeshStandardMaterial({ map: capMap, emissiveMap: capMap, emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 1 });
    this.wallMats = [side, side, top, side, side, side];
    const lowMap = lowCapTexture();
    // The rim glows a little (emissive map = the cap), the dark inside stays dark.
    const lowTop = new THREE.MeshStandardMaterial({ map: lowMap, emissiveMap: lowMap, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 1 });
    this.lowWallMats = [side, side, lowTop, side, side, side];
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
      const l = new THREE.PointLight(hex('orange'), 0, 6, 1.6);
      this.lights.push(l);
      this.group.add(l);
    }
    for (const m of new Set([this.floorMat, ...this.wallMats, ...this.lowWallMats, this.lipMat])) fadeToFog(m, this.dim);
    for (const m of [top, lowTop, this.lipMat]) this.glows.push({ m, base: m.emissiveIntensity });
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
    this.poolWall.set(plain ? '#c08040' : mood.fire).multiplyScalar(plain ? 1 : 0.72);
    this.poolFloor.set(plain ? '#c07030' : mood.fire).multiplyScalar(plain ? 1 : 0.66);
    this.flameTint.setRGB(mood.flame[0], mood.flame[1], mood.flame[2]);
    for (const l of this.lights) l.color.set(mood.fire);
    const start = { c: Math.floor(run.player.x / 32), r: Math.floor(run.player.y / 32) };
    this.puddles.setFloor(m, start, mood.puddles);
    this.cols = m.cols;
    this.group.remove(this.floor, this.walls, this.lowWalls, this.lips, this.ghosts);
    this.floor.dispose();
    this.walls.dispose();
    this.lowWalls.dispose();
    this.lips.dispose();
    this.ghosts.dispose();
    this.ground.setFloor(m.cols, m.rows);
    this.ghostAt = [];
    this.floorsAt.length = 0;
    this.floorsAt.push(...floorCells(m), ...propFloorCells(m));
    this.wallsAt = wallCells(m);
    this.floor = instanced(tileGeo, this.floorMat, this.floorsAt.length);
    this.walls = instanced(wallGeo, this.wallMats, this.wallsAt.length);
    this.lowWalls = instanced(wallGeo, this.lowWallMats, this.wallsAt.length);
    this.lips = instanced(wallGeo, this.lipMat, this.wallsAt.length * 4);
    this.ghosts = instanced(wallGeo, this.ghostMat, m.cols * m.rows);
    this.group.add(this.floor, this.walls, this.lowWalls, this.lips, this.ghosts);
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
      if (!ch) byChunk.set(k, (ch = { group: null, props: [], shown: 0 }));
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
      ch.props.push({ cell: d.r * m.cols + d.c, stat: [...keep] as THREE.Mesh[], dyn });
      if (propBurns(look)) {
        for (const f of fires) {
          const p = g.localToWorld(new THREE.Vector3(f.x, f.y, f.z));
          this.fires.push({ x: p.x, y: p.y + 0.15, z: p.z, cell: d.r * m.cols + d.c });
        }
      }
    }
    this.chunks.push(...byChunk.values());
    // LF18: chains, sconces and webs keep off torch and banner walls; the wall-top rim burns in the floor's fire colour.
    const busy = new Set([...this.torches.map((t) => t.r * m.cols + t.c), ...this.wallBanners.map((b) => (b.r - 1) * m.cols + b.c)]);
    this.dressing.setFloor(m, busy, plain ? hex('gold') : mood.fire, this.look.torchReach, this.look.dark);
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
      for (const f of this.floorsAt) {
        if (!seen.has(f.r * this.cols + f.c)) continue;
        this.m.makeTranslation(f.c + 0.5, 0, f.r + 0.5);
        this.floor.setMatrixAt(n, this.m);
        const h = 0.82 + (cellHash(f.c, f.r, 2) % 5) * 0.05;
        const tone = FLOOR_TONES[cellHash(Math.floor(f.c / 3), Math.floor(f.r / 3), 9) % FLOOR_TONES.length]!;
        const ft = this.mood?.floorTint ?? [1, 1, 1];
        this.floor.setColorAt(n, this.tint.setRGB(tone[0] * h * ft[0], tone[1] * h * ft[1], tone[2] * h * ft[2]));
        n++;
      }
      this.floor.count = n;
      this.floor.instanceMatrix.needsUpdate = true;
      if (this.floor.instanceColor) this.floor.instanceColor.needsUpdate = true;
      // Light pools: one soft warm disc on the floor at every seen fire (wall torches throw theirs out into the room), plus the cold exit glow.
      let pn = 0;
      for (const f of this.fires) {
        if (!seen.has(f.cell) || pn >= this.fires.length) continue;
        const wall = f.y > 1.1;
        const r = (wall ? 4.2 : 3.4) * this.look.pool;
        this.m.compose(this.v.set(f.x, 0.075, f.z + (wall ? 0.55 : 0)), this.q, this.s.set(r, 1, r));
        this.pools.setMatrixAt(pn, this.m);
        this.pools.setColorAt(pn++, this.tint.copy(wall ? this.poolWall : this.poolFloor).multiplyScalar(this.look.pool));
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
        if (!near) continue;
        const cut = wallCut(w.c + 0.5, w.r + 0.5, avatar.x, avatar.z, g);
        const h = cut ? CRYPT_WALL_STUB : frontWall(run.map, w.c, w.r, g) ? CRYPT_WALL_FRONT : CRYPT_WALL_H + (cellHash(w.c, w.r, 4) % 3) * 0.04;
        raw.set(w.r * cols + w.c, h);
      }
      // FIXLIST CX-9: a low run broken by one or two full blocks drops low as one piece (one continuous cap per run).
      const heights = evenLowRuns(raw, cols);
      const wt = this.mood?.floorTint ?? [1, 1, 1];
      for (const [k, h] of heights) {
        const c = k % cols;
        const r = (k - c) / cols;
        this.m.compose(this.v.set(c + 0.5, 0, r + 0.5), this.q, this.s.set(1, h, 1));
        const isLow = lowWall(h);
        if (isLow) this.lowCells.add(k);
        const mesh = isLow ? this.lowWalls : this.walls;
        const i = mesh === this.walls ? n++ : low++;
        mesh.setMatrixAt(i, this.m);
        // CX-9: low walls share ONE shade (the per-block shade made every cap its own slab); full walls keep their stone variety.
        const ws = isLow ? 0.92 : 0.85 + (cellHash(c, r, 6) % 4) * 0.05;
        mesh.setColorAt(i, this.tint.setRGB(ws * wt[0], ws * wt[1], ws * wt[2]));
      }
      this.walls.count = n;
      this.lowWalls.count = low;
      // FIXLIST S-2: the lip only where a low cap steps down (to the floor or a lower wall): a wall run reads as one low wall.
      const blocks = run.map.blocks;
      const solid = new Set(propFloorCells(run.map).map((p) => p.r * cols + p.c));
      const nextOf = (c: number, r: number): 'floor' | number | null => {
        if (c < 0 || r < 0 || c >= cols || r >= run.map.rows) return null;
        const k = r * cols + c;
        if (blocks[k] === 'floor' || solid.has(k)) return 'floor';
        return heights.get(k) ?? null;
      };
      let ln = 0;
      for (const k of this.lowCells) {
        const c = k % cols;
        const r = (k - c) / cols;
        const h = heights.get(k)!;
        const lips = capLips(h, SIDES.map(([dc, dr]) => nextOf(c + dc, r + dr)));
        SIDES.forEach(([dc, dr], i) => {
          if (!lips[i] || ln >= this.lips.instanceMatrix.count) return;
          const x = c + 0.5 + dc * (0.5 - LIP_W / 2);
          const z = r + 0.5 + dr * (0.5 - LIP_W / 2);
          this.m.compose(this.v.set(x, h - 0.004, z), this.q, this.s.set(dc === 0 ? 1 : LIP_W, LIP_H, dr === 0 ? 1 : LIP_W));
          this.lips.setMatrixAt(ln++, this.m);
        });
      }
      this.lips.count = ln;
      this.dressing.layout(run.map, heights, this.lowCells, seen, solid);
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
        const gt = this.mood?.floorTint ?? [1, 1, 1];
        const gs = 0.8 + (cellHash(c, r, 6) % 4) * 0.06;
        this.ghosts.setColorAt(gn++, this.tint.setRGB(gs * gt[0], gs * gt[1], gs * gt[2]));
      }
      this.ghosts.count = gn;
      for (const mesh of [this.walls, this.lowWalls, this.lips, this.ghosts]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      // FIXLIST S-11: torch brackets and wall banners only on walls standing at full height (on a cut wall they hung in mid air,
      // through the avatar's head).
      let t = 0;
      for (const c of this.torches) {
        if (!seen.has((c.r + 1) * cols + c.c) || this.lowCells.has(c.r * cols + c.c) || t >= 64) continue;
        this.m.makeTranslation(c.c + 0.5, 0.95, c.r + 1.04);
        this.brackets.setMatrixAt(t++, this.m);
      }
      this.brackets.count = t;
      this.brackets.instanceMatrix.needsUpdate = true;
      let b = 0;
      const [rodM, clothM, goldM] = this.bannerMeshes as [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh];
      for (const wb of this.wallBanners) {
        const wall = (wb.r - 1) * cols + wb.c;
        if (!seen.has(wb.r * cols + wb.c) || this.lowCells.has(wall) || !heights.has(wall)) continue;
        this.m.makeTranslation(wb.c + 0.5, 0, wb.r + 0.5);
        for (const mesh of this.bannerMeshes) mesh.setMatrixAt(b, this.m);
        clothM.setColorAt(b, this.tint.set(hex(wb.navy ? 'navy' : 'crimson')));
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

  /** Per frame: flames flicker, the warm light pool follows the nearest seen fires, chest lids swing. */
  update(dtS: number, t: number, seen: ReadonlySet<number>, avatar: { x: number; z: number }): void {
    this.puddles.update(t, reducedMotion());
    let n = 0;
    for (let i = 0; i < this.torches.length && n < 64; i++) {
      const c = this.torches[i]!;
      if (!seen.has((c.r + 1) * this.cols + c.c) || this.lowCells.has(c.r * this.cols + c.c)) continue;
      const k = 0.85 + Math.sin(t * 11 + i * 1.7) * 0.1 + Math.sin(t * 23 + i) * 0.05;
      const low = this.look.flame;
      this.m.compose(this.v.set(c.c + 0.5, 1.29, c.r + 1.04), this.q, this.s.set(0.4 + 0.6 * low, k * low, 0.4 + 0.6 * low));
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
      l.intensity = 2.6 * this.look.fireLight * (0.88 + Math.sin(t * 9 + i * 2) * 0.08 + Math.sin(t * 21 + i) * 0.04);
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
