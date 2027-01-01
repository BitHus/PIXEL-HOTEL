// 3D dig mine map: the cave of a run (DungeonRun.map + run.dig) as INSTANCED blocks, one InstancedMesh per kind with the data-driven
// look (mineLooks.ts, the room blocks' textures), floor tiles, crack overlays per stage, the rare-block glint, cave-in tiles (the crack
// tell, the rubble), the portal arch and the cave lights (mineCaves.json light hint). M1 22 DEC: a cave floor shows the whole cave round the avatar and rock fills the rest of the screen, in the depth band's stone (mineBand.ts).
// Walls between the avatar and the camera sink into the floor in whole pieces, eased (mineLayout.ts lowRocks, core/riseFall.ts). MINE CAVES (slice 2, run.dig.cave): a CAVE MODE: floor on floor and node cells,
// rock walls round the floor (two blocks tall where they hide nothing), nodes = low rocks / ore / crystals (caveNodes.ts), the LADDER instead of the portal,
// a glint on the ladder rock while the hint is on, a warm pool of light at the avatar. Draws only: the rules are in shared/.
import * as THREE from 'three';
import { DIG_CAVEIN_TELL_MS, DIG_COLS, DIG_ROWS, caveSaltAt, digHitProgress, getMineCave, glintingCells, hitNodes, nodeHits, type DungeonRun, type MineBlockId, type PaletteName } from '@pixel-hotel/shared';
import { crackTexture, lookFaces } from '../blocks/blockTextures.ts';
import { faceSheet, faceSheetFailed, onFaceSheet } from '../blocks/faceAtlas.ts';
import { PUNCH_FLASH_MS, PUNCH_MS, punchSquash } from './digFeel.ts';
import { glowTexture } from '../square/townNight3d.ts';
import { starGeometry } from '../fx/starGlint.ts';
import { reducedMotion } from '../core/particles3d.ts';
import type { BlockLook } from '../blocks/blockLooks.ts';
import { rampShade } from '../core/ramps.ts';
import { hex, mat, pixelTexture } from '../kit.ts';
import { isSizedOre, type RockSize } from './mineRocks.ts';
import { buildBeam, buildLadder, buildPool, fleckGeometry, isOreKind, glowPatch, nodeGeometry, nodeHeight, nodeMaterial, type LadderLook } from './caveNodes.ts';
import { bandStone, decorMaterial } from './bandStone3d.ts';
import { boulderGeometry, rockPropGeometry, wallStoneGeometry } from './rockShapes3d.ts';
import { HurtNodes3d } from './hurtNodes3d.ts';
import { mineBandAt, toneHex, type MineBandLook } from './mineBand.ts';
import { mist, setMistView, worldRock } from './mineMist3d.ts';
import { CUT_H, ROCK_LOW_H, boulders, lowRocks, rockFull, type Boulder, type RockFeature, caveFloorCells, cellHash, cutsView, isCaveRun, isRock, kindCounts, ladderOpen, MASS_ACROSS, MASS_ALONG, massCells, clearHeight, nodeCells, nodeCounts, nodeLook, nodeState, rimCells, rockFace, rockTimber, seenCells, viewCells, WALL_H, ROCK_PROP_H, rockFeatures, type RockPropKind } from './mineLayout.ts';
import { ladderHintAfterGuardian, lodeGlowCells, seamGlintCells } from './mineGuardian.ts';
import { caveLightLook, mineBlockLook } from './mineLooks.ts';
import { wallNodes, type WallNode } from './wallVeins.ts';
import { HeartTrail3d } from './heartTrail3d.ts';
import { floorLook } from './mineMood.ts';
import { MineWater3d, WATER_BED } from './mineWater3d.ts';
import { Cast, inView, RiseFall, type ViewHalf } from '../core/riseFall.ts';
import { isPocketProp, pocketGeometry, pocketMaterials, pocketPropH } from './pocketModels.ts';

/** How much of a mood's colour the floor takes, and how light it is against the plain floor. */
const GROUND_TINT = 0.5;
const GROUND_LIFT = 1.35;
/** Real point lights for the caves near the avatar (always in the scene, unused at 0: no shader recompiles). */
const CAVE_LIGHTS = 3;
const MAX_GLINTS = 32;
const MAX_LODE_GLOW = 20;
/** MINE LANTERN 20 DEC: room for the ring's burning lanterns' pools after the lode glows. */
const MAX_RING_GLOW = 12;
const MAX_HAZARDS = 64;

const blockGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const crackGeo = new THREE.BoxGeometry(1.012, 1.012, 1.012).translate(0, 0.5, 0);
// The dug floor sits a little LOWER than the rock's foot (RUN 3D-3 #4: open ground reads as a pit, the rock as raised blocks).
// M1 22 DEC: only its top is ever seen, so it is one flat square.
const tileGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, -0.03, 0);
// 17 Dec: a soft round pool of ore light on the floor round the node's foot (was a flat square over the rock: read as a glitch).
const lodeGeo = new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2);
// 17 Dec: the glint is a flat four-point star facing the camera (was a white octahedron: read as a floating square).
const glintGeo = starGeometry(0.13, 0.028);
const tellGeo = new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2);
const rubbleGeo = new THREE.DodecahedronGeometry(0.22, 0);
const UP = new THREE.Vector3(0, 1, 0);
const FWD = new THREE.Vector3(0, 0, 1);
/** 25 DEC: the cave wall stones and the boulders of the rock mass (rockShapes3d.ts). */
const rockGeo = wallStoneGeometry();
const massGeo = boulderGeometry();
const PROP_KINDS: RockPropKind[] = ['spire', 'beams', 'cart', 'lamp', 'crystal'];
/** Seconds in which a rock takes most of its new height (no popping while you walk). */
const EASE_S = 0.14;
const MAX_PROPS = 48;
/** Room round the picture (units): a thing this near its edge still shows (it is tall, and the view leans into the cave). */
const PAD_VIEW = 6;
/** M1 22 DEC: room for the rock mass (an ellipse round the avatar, mineLayout.ts massCells) and the ore flecks in the walls. */
const MASS_MAX = Math.ceil(Math.PI * (MASS_ACROSS + 1) * (MASS_ALONG + 1));
const MAX_FLECKS = 48;
const FACE_YAW = [Math.PI, 0, -Math.PI / 2, Math.PI / 2];
/** Seconds the ladder takes to pop in. */
const LADDER_POP_S = 0.45;

/** M4: the light of a cap you can pick. */
const capColour = (cap: string | undefined): PaletteName | null => (cap === 'glowcap' ? 'cyan' : cap ? 'butter' : null);

/** The ore lumps in a wall; coal a step lighter than it is, else black lumps on pale stone read as holes. */
const fleckColour = (kind: MineBlockId): string => hex(kind === 'coal' ? 'dusk' : mineBlockLook(kind).detail);

/** A colour lighter (k > 0) or darker (k < 0) as a whole ramp step (core/ramps.ts), as a CSS hex. */
const tone = rampShade;

const rimmed = new Map<string, THREE.CanvasTexture>();
/**
 * RUN 3D-3 #4: a block's top with a chiselled rim (1 px dark outline, a light bevel on the top-left edges, a dark one bottom-right),
 * so solid rock reads as a raised block with an edge, never as paving of the floor. One texture per look.
 */
function rimTop(look: BlockLook, src: THREE.CanvasTexture): THREE.CanvasTexture {
  let t = rimmed.get(look.key);
  if (t) return t;
  const img = src.image as HTMLCanvasElement;
  const top = hex(look.top);
  const paint = (g: CanvasRenderingContext2D): void => {
    const n = 32; // the rim is drawn in texels of a 32 face, whatever the size of the baked one
    g.setTransform(img.width / n, 0, 0, img.width / n, 0, 0);
    g.drawImage(img, 0, 0, n, n);
    g.fillStyle = tone(top, 0.45);
    g.fillRect(1, 1, n - 2, 2);
    g.fillRect(1, 1, 2, n - 2);
    g.fillStyle = tone(top, 0.7);
    g.fillRect(1, 1, n - 3, 1);
    g.fillStyle = tone(top, -0.45);
    g.fillRect(1, n - 3, n - 2, 2);
    g.fillRect(n - 3, 1, 2, n - 2);
    g.fillStyle = '#181425';
    g.fillRect(0, 0, n, 1);
    g.fillRect(0, n - 1, n, 1);
    g.fillRect(0, 0, 1, n);
    g.fillRect(n - 1, 0, 1, n);
  };
  t = pixelTexture(img.width, paint);
  t.magFilter = THREE.LinearFilter;
  const own = t;
  if (!faceSheet() && !faceSheetFailed()) onFaceSheet(() => { paint((own.image as HTMLCanvasElement).getContext('2d')!); own.needsUpdate = true; });
  rimmed.set(look.key, t);
  return t;
}

function lookMaterials(look: BlockLook): THREE.MeshStandardMaterial[] {
  const f = lookFaces(look);
  const make = (map: THREE.Texture, light: THREE.Texture = map): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ map, roughness: 1 - look.shine * 0.7, metalness: look.shine > 0.6 ? 0.3 : 0 });
    if (look.opacity < 1) Object.assign(m, { transparent: true, opacity: look.opacity });
    if (look.glow > 0) Object.assign(m, { emissive: new THREE.Color('#ffffff'), emissiveMap: light, emissiveIntensity: look.glow });
    return m;
  };
  const side = make(f.side, f.glowSide);
  // Side faces a step darker than the top: the top catches the light, so the block edge reads (RUN 3D-3 #4).
  side.color.setScalar(0.66);
  const top = make(rimTop(look, f.top), f.glowTop);
  return [side, side, top, side, side, side];
}

function instanced(geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], cap: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, m, Math.max(1, cap));
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

/** A mesh of the map: a kind, or an ore of another size (oreSize.ts) or the heart of a vein. */
type LookKey = MineBlockId | `${'small' | 'big' | 'heart'}:${MineBlockId}`;

export class MineMap3d {
  readonly group = new THREE.Group();
  private kinds = new Map<LookKey, { mesh: THREE.InstancedMesh; cells: number[] }>();
  /** ORE SIZES and VEIN HEARTS: the cells this floor started with that are not normal, the hearts' colour trails, and crumbled nodes that still look like ore until their turn. */
  private readonly sizes = new Map<number, 'small' | 'big' | 'heart'>();
  private readonly trail: HeartTrail3d;
  /** EVERY RUN ANOTHER MINE: the lakes of a floor. */
  private readonly water: MineWater3d;
  private readonly ground = new THREE.Color(1, 1, 1);
  private readonly ghosts = new Map<number, MineBlockId>();
  private floor: THREE.InstancedMesh;
  private readonly cracks: THREE.InstancedMesh[] = [];
  /** Cave mode: the nodes that were hit (cracked, nearly broken). The crack boxes are for the old dig floors and the lantern ring's models. */
  private readonly hurt = new HurtNodes3d(nodeMaterial(0.6));
  private hurtState = new Map<number, 1 | 2>();
  private readonly glints: THREE.InstancedMesh;
  private readonly tells: THREE.InstancedMesh;
  private readonly looseTiles: THREE.InstancedMesh;
  /** GP3-8: a soft glow over each standing node of an ore lode (same colour as the ore). */
  private readonly lodes: THREE.InstancedMesh;
  private readonly rubble: THREE.InstancedMesh;
  private readonly lights: THREE.PointLight[] = [];
  readonly portal = new THREE.Group();
  private readonly portalGlow: THREE.MeshStandardMaterial;
  private readonly portalLight: THREE.PointLight;
  private readonly portalRing: THREE.Mesh;
  private caves: { x: number; z: number; color: string; intensity: number; range: number }[] = [];
  // MINE CAVES: cave mode state.
  private cave = false;
  /** WALLS 17 DEC: the cave's rock walls (was a knee-high black slab per chunk): chunky rock blocks, cut low in front of the avatar,
   *  ONE instanced draw call; timber shoring frames on some cave faces (one more). */
  private rocks: THREE.InstancedMesh;
  private band: MineBandLook = mineBandAt(1);
  /** The band's piece in some tall walls (timber, marble rib, crystal, shards; bandStone3d.ts), one draw call. */
  private timbers: THREE.InstancedMesh;
  /** The wall cell of each piece in `timbers`. */
  private readonly timberAt: number[] = [];
  private readonly timberMat = decorMaterial();
  /** M1 22 DEC: the rock that fills the screen round the cave, and the ore flecks in the wall beside a vein's nodes. */
  private readonly mass: THREE.InstancedMesh;
  /** 25 DEC: the dark between the boulders, what lies on the rock (one mesh per kind) and the warm patch round a lamp on it. */
  private readonly crevice: THREE.Mesh;
  private props: THREE.InstancedMesh[] = [];
  private readonly propMat: THREE.MeshStandardMaterial;
  /** The dripstones on the rock: wet, with round normals. */
  private readonly wetMat = mist(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.05 }), 0.35);
  private readonly lampGlow: THREE.InstancedMesh;
  private readonly flecks: THREE.InstancedMesh;
  private readonly floorMat: THREE.MeshStandardMaterial;
  /** The cells shown on this floor (the cave round the avatar and all shown before) and the dark hint of the way on. */
  private readonly shown = new Set<number>();
  /** M3: the ore that stands in a wall now (cell -> its open side), and the rock instances behind it (for a tap on the wall). */
  private inWall = new Map<number, WallNode>();
  private readonly wallRocks = new Map<number, number>();
  private hint: number[] = [];
  private shownFrom = -1;
  /** A soft column of light over the ladder once the ladder hint is on: a far goal seen over the walls. */
  private readonly beam: THREE.Mesh;
  private readonly ladder: LadderLook = buildLadder();
  private readonly pool = buildPool();
  /** Seconds since the ladder was revealed (null = not shown yet); it pops in over LADDER_POP_S. */
  private ladderAge: number | null = null;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private key = '';
  private run: DungeonRun | null = null;
  private seen: ReadonlySet<number> = new Set();
  private cutKey = '';
  /** 27 Dec: how far up every wall rock stands (key = its cell), the boulders and the things on them. All of them sink and rise whole, never blink. */
  private readonly rise = new RiseFall();
  private readonly up = new Map<number, number>();
  private rims: number[] = [];
  private low: ReadonlySet<number> = new Set();
  private readonly mounds = new Cast<Boulder>();
  private readonly features = new Cast<RockFeature>();
  private half: ViewHalf = { across: 9, along: 14 };
  /** The heights now drawn of the boulders (25 DEC): they glide to a new height. */
  private readonly shownH = new Map<number, number>();
  private easing = false;
  private easeAt = 0;
  private easeK = 1;
  private lastAvatar = { x: 0, z: 0 };
  private lastG = { x: 0, z: 1 };
  /** The camera's rotation: the glint stars face it (setView, every frame from mine3d). */
  private readonly viewQ = new THREE.Quaternion();
  private readonly spinQ = new THREE.Quaternion();
  /** Cells punched just now (cell -> ms since, dug share 0..1), for the squash and flash (digFeel.ts). */
  private readonly punches = new Map<number, { age: number; progress: number }>();
  /** DIG + FIGHT FEEL: the hits each crack was last drawn with, and cells whose new crack waits for the pickaxe (cell -> hits shown). */
  private shownHits = new Map<number, number>();
  private readonly pending = new Map<number, number>();
  private readonly white = new THREE.Color(1, 1, 1);
  private readonly salt = new THREE.Color(3, 3, 3);
  private readonly tint = new THREE.Color();
  private readonly flash = new THREE.Color(2, 2, 2);

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    this.floorMat = mist(worldRock(new THREE.MeshStandardMaterial({ map: bandStone(this.band).floorMap, roughness: 1 }), 2, true), 0.85);
    this.floor = instanced(tileGeo, this.floorMat, DIG_COLS * DIG_ROWS);
    this.floor.receiveShadow = false;
    this.group.add(this.floor);
    for (let stage = 1; stage <= 3; stage++) {
      const c = instanced(crackGeo, new THREE.MeshBasicMaterial({ map: crackTexture(stage), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 64);
      this.cracks.push(c);
      this.group.add(c);
    }
    this.group.add(this.hurt.mesh);
    this.glints = instanced(glintGeo, new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), MAX_GLINTS);
    this.tells = instanced(tellGeo, new THREE.MeshBasicMaterial({ color: hex('orange'), transparent: true, opacity: 0.55, depthWrite: false }), MAX_HAZARDS);
    this.rubble = instanced(rubbleGeo, mat('slate'), MAX_HAZARDS * 3);
    this.lodes = instanced(lodeGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, map: glowTexture(), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_LODE_GLOW + MAX_RING_GLOW);
    this.looseTiles = instanced(tellGeo, new THREE.MeshBasicMaterial({ map: crackTexture(3), transparent: true, depthWrite: false }), MAX_HAZARDS);
    this.trail = new HeartTrail3d(this.group);
    this.water = new MineWater3d(this.group);
    this.group.add(this.glints, this.tells, this.looseTiles, this.rubble, this.lodes);
    for (let i = 0; i < CAVE_LIGHTS; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 8, 1.4);
      this.lights.push(l);
      this.group.add(l);
    }
    // THE PORTAL: an original rune arch of stone with a swirling glow inside (the exit of the depth).
    this.portalGlow = new THREE.MeshStandardMaterial({ color: hex('orchid'), emissive: new THREE.Color(hex('magenta')), emissiveIntensity: 1.6, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const pillarStone = mat('steel');
    const rune = mat('orchid', 1.4);
    for (const sx of [-0.42, 0.42]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.25, 0.24), pillarStone);
      pillar.position.set(sx, 0.62, 0);
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.02), rune);
      mark.position.set(sx, 0.7, 0.13);
      this.portal.add(pillar, mark);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 6, 14, Math.PI), pillarStone);
    arch.position.y = 1.2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), this.portalGlow);
    disc.scale.set(1, 1.55, 1);
    disc.position.y = 0.72;
    this.portalRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex('orchid'), transparent: true, opacity: 0.5, depthWrite: false }));
    this.portalRing.position.y = 0.02;
    this.portalLight = new THREE.PointLight(hex('orchid'), 3, 5, 1.4);
    this.portalLight.position.y = 1;
    this.portal.add(arch, disc, this.portalRing, this.portalLight);
    this.portal.visible = false;
    this.group.add(this.portal);
    this.group.add(this.ladder.group, this.pool);
    this.pool.visible = false;
    const stone = bandStone(this.band);
    this.rocks = instanced(rockGeo, stone.rim, 1);
    this.timbers = instanced(stone.decor, this.timberMat, 1);
    this.mass = instanced(massGeo, stone.mass, MASS_MAX);
    this.mass.name = 'mine-mass';
    this.crevice = new THREE.Mesh(new THREE.PlaneGeometry(64, 64).rotateX(-Math.PI / 2), stone.crevice);
    this.crevice.visible = false;
    this.crevice.name = 'mine-mass';
    this.propMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
    glowPatch(this.propMat, 0.7);
    mist(this.propMat, 0.35);
    this.lampGlow = instanced(lodeGeo, new THREE.MeshBasicMaterial({ color: hex('clay'), map: glowTexture(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_PROPS);
    this.group.add(this.crevice, this.lampGlow);
    const fleckMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 });
    glowPatch(fleckMat, 0.6);
    this.flecks = instanced(fleckGeometry(), mist(fleckMat, 0.45), MAX_FLECKS);
    this.beam = buildBeam();
    this.group.add(this.rocks, this.timbers, this.mass, this.flecks, this.beam);
  }

  /** A new floor (enter, deeper): the kind meshes are sized to it, the caves' lights and the portal are placed. */
  setFloor(run: DungeonRun): void {
    for (const k of this.kinds.values()) this.group.remove(k.mesh);
    this.kinds.clear();
    this.cave = isCaveRun(run);
    this.group.remove(this.rocks, this.timbers);
    this.rocks.dispose();
    this.timbers.dispose();
    const cells = this.cave ? run.map.cols * run.map.rows : 1;
    // M1 22 DEC: the depth's band dresses the rock, the floor and the wall pieces.
    this.band = mineBandAt(run.floor);
    const stone = bandStone(this.band);
    this.rocks = instanced(rockGeo, stone.rim, cells);
    this.setProps(this.band);
    this.crevice.material = stone.crevice;
    this.crevice.visible = this.cave;
    this.lampGlow.count = 0;
    this.shownH.clear();
    this.rise.clear();
    this.up.clear();
    this.mounds.clear();
    this.features.clear();
    this.easing = false;
    this.timbers = instanced(stone.decor, this.timberMat, Math.ceil(cells / 3));
    this.mass.material = stone.mass;
    this.mass.count = 0;
    this.flecks.count = 0;
    this.floorMat.map = stone.floorMap;
    (this.pool.material as THREE.MeshBasicMaterial).color.set(hex(this.band.pool)).multiplyScalar(0.3);
    this.shown.clear();
    this.hint = [];
    this.shownFrom = -1;
    this.beam.visible = false;
    this.group.add(this.rocks, this.timbers);
    this.pool.visible = this.cave;
    this.ladder.parts.visible = false;
    this.ladder.light.intensity = 0;
    this.ladderAge = null;
    this.ladderFresh = false;
    this.lingering.clear();
    this.pending.clear();
    this.punches.clear();
    this.sizes.clear();
    this.ghosts.clear();
    for (const [cell, size] of Object.entries(run.dig?.sizes ?? {})) this.sizes.set(Number(cell), size);
    for (const h of run.dig?.hearts ?? []) this.sizes.set(h.cell, 'heart');
    const sized = new Map<LookKey, number>();
    for (const cell of this.sizes.keys()) {
      const key = this.lookKey(cell, run.dig!.kinds[cell] as MineBlockId);
      sized.set(key, (sized.get(key) ?? 0) + 1);
    }
    for (const [key, max] of sized) {
      const [size, kind] = key.split(':') as [RockSize, MineBlockId];
      const mesh = instanced(nodeGeometry(kind, this.band, 0, size), nodeMaterial(size === 'heart' ? 0.3 : 0.45), max); // the mist takes less of a heart: it lures from afar
      for (let i = 0; i < max; i++) mesh.setColorAt(i, this.white);
      mesh.userData.kind = key;
      this.kinds.set(key, { mesh, cells: [] });
      this.group.add(mesh);
    }
    this.trail.setFloor(run);
    this.water.setFloor(run, this.band);
    // The stone underfoot takes a part of the run's (or the shaft's) colour, a little lighter: no two moods walk on the same floor.
    const look = floorLook(run);
    this.ground.setScalar(1);
    if (look) {
      this.ground.lerp(this.tint.set(hex(look.light)), GROUND_TINT);
      this.ground.multiplyScalar(GROUND_LIFT / (0.2126 * this.ground.r + 0.7152 * this.ground.g + 0.0722 * this.ground.b));
    }
    const counts = this.cave ? nodeCounts(run) : kindCounts(run);
    // MINE LANTERN 20 DEC: a tap flips lanterns between dark and lit, so both kinds get room for the whole ring from the start
    // (sized by the floor's first counts, a kind missing at the start had no mesh and a lit lantern never showed).
    const ring = run.dig?.hollow?.lanterns.length ?? 0;
    if (ring > 0) for (const id of ['lantern_dark', 'lantern_lit'] as const) counts.set(id, ring);
    for (const [id, n] of counts) {
      const look = mineBlockLook(id);
      // MINE LANTERN 20 DEC: the lantern ring's lanterns and chest are models (pocketModels.ts), not rocks.
      const prop = this.cave && isPocketProp(id);
      const mesh = prop
        ? instanced(pocketGeometry(id, run.dig?.hollow?.open === true), pocketMaterials(id), n)
        : this.cave ? instanced(nodeGeometry(id, this.band), nodeMaterial(isOreKind(id) ? 0.45 : 0.8), n) : instanced(blockGeo, lookMaterials(look), n);
      for (let i = 0; i < n; i++) mesh.setColorAt(i, this.white);
      mesh.userData.kind = id;
      this.kinds.set(id, { mesh, cells: [] });
      this.group.add(mesh);
    }
    this.caves = (run.map.caveTypes ?? []).flatMap((id, i) => {
      const room = run.map.rooms[i];
      const look = room ? caveLightLook(getMineCave(id).light) : null;
      return room && look ? [{ x: room.x + room.w / 2, z: room.y + room.h / 2, color: hex(look.color), intensity: look.intensity, range: look.range }] : [];
    });
    this.portal.position.set(run.map.exit.c + 0.5, 0, run.map.exit.r + 0.5);
    this.ladder.group.position.set(run.map.exit.c + 0.5, 0, run.map.exit.r + 0.5);
    this.beam.position.set(run.map.exit.c + 0.5, 0, run.map.exit.r + 0.5);
    this.key = '';
    this.cutKey = '';
  }

  /** The band's things on the rock. */
  private setProps(band: MineBandLook): void {
    for (const p of this.props) {
      this.group.remove(p);
      p.geometry.dispose();
      p.dispose();
    }
    this.props = PROP_KINDS.map((kind) => {
      const geo = rockPropGeometry(kind, `#${new THREE.Color(toneHex(band.rock)).multiplyScalar(2).getHexString()}`, hex(band.prop.accent), hex('oak'));
      const mesh = instanced(geo, kind === 'spire' ? this.wetMat : this.propMat, MAX_PROPS);
      mesh.name = 'mine-mass';
      this.group.add(mesh);
      return mesh;
    });
  }

  /** The height to draw this frame on the way to `target` (a rock seen for the first time starts there). */
  private ease(key: number, target: number): number {
    const prev = this.shownH.get(key);
    let v = prev === undefined ? target : prev + (target - prev) * this.easeK;
    if (Math.abs(target - v) < 0.03) v = target;
    else this.easing = true;
    this.shownH.set(key, v);
    return v;
  }

  /**
   * M1 22 DEC: what is drawn: everything the light touched (`seen`) and, on a cave floor, the whole cave round the avatar (viewCells).
   * Grown when the avatar enters another cell or the cave changes. Look only: enemies and gas still need the light.
   */
  viewSeen(run: DungeonRun, seen: ReadonlySet<number>, avatar: { x: number; z: number }): ReadonlySet<number> {
    if (!isCaveRun(run)) return seen;
    const at = Math.floor(avatar.z) * run.map.cols + Math.floor(avatar.x);
    const from = at + (run.dig?.rev ?? 0) * 10000;
    if (from !== this.shownFrom) {
      this.shownFrom = from;
      for (const c of seen) this.shown.add(c);
      this.hint = viewCells(run, at, this.shown);
    }
    return this.shown;
  }

  /** Redraws when the cave changed (dig.rev), the shown cells grew, or the avatar / camera moved to another cut. */
  refresh(run: DungeonRun, seen: ReadonlySet<number>, seenSize: number, avatar: { x: number; z: number }, g: { x: number; z: number }, half: ViewHalf): void {
    this.run = run;
    this.half = half;
    this.seen = seen;
    setMistView(avatar.x, avatar.z, g);
    this.lastAvatar = avatar;
    this.lastG = g;
    const key = `${run.dig?.rev}|${seenSize}|${run.map.n}`;
    const cutKey = `${Math.floor(avatar.x * 2)},${Math.floor(avatar.z * 2)},${g.x.toFixed(1)},${g.z.toFixed(1)},${half.along.toFixed(0)},${half.across.toFixed(0)}`;
    if (key === this.key && cutKey === this.cutKey) {
      if (this.easing || this.rise.moving || this.mounds.moving || this.features.moving) this.drawRocks(run, seen, g);
      return;
    }
    this.key = key;
    this.cutKey = cutKey;
    const cols = run.map.cols;
    const cave = this.cave;
    const kinds = run.dig?.kinds ?? [];
    let open: number[];
    if (cave) {
      // CAVE MODE: nodes (low rocks, hashed yaw / scale), floor under every non-bedrock cell, rims merged per chunk.
      const nodes = nodeCells(run, seen);
      this.inWall = new Map(wallNodes(run, seen).map((n) => [n.cell, n]));
      // MINE 10 Dec: a node broken by the rule keeps standing until the pickaxe lands (linger), then bursts.
      for (const [cell, id] of this.lingering) {
        if (run.dig?.kinds[cell] || !seen.has(cell)) continue;
        let list = nodes.get(id);
        if (!list) nodes.set(id, (list = []));
        list.push(cell);
      }
      // VEIN HEARTS: a crumbled node still looks like ore until its turn comes (crumble); a heart has its own mesh.
      const look = new Map<LookKey, number[]>(nodes);
      if (this.ghosts.size > 0) {
        look.set('stone', (nodes.get('stone') ?? []).filter((c) => !this.ghosts.has(c)));
        for (const [cell, id] of this.ghosts) if (seen.has(cell)) look.set(id, [...(look.get(id) ?? []), cell]);
      }
      if (this.sizes.size > 0) {
        for (const id of [...look.keys()]) {
          const cells = look.get(id)!;
          look.set(id, []);
          for (const cell of cells) {
            const key = this.lookKey(cell, id as MineBlockId);
            const list = look.get(key);
            if (list) list.push(cell);
            else look.set(key, [cell]);
          }
        }
      }
      this.trail.show(run, seen);
      this.water.show(run, seen);
      // MINE LANTERN 20 DEC: the miners' chest throws its lid back once every lantern burned.
      const chest = this.kinds.get('hollow_chest');
      if (chest) chest.mesh.geometry = pocketGeometry('hollow_chest', run.dig?.hollow?.open === true);
      this.hurtState = this.findHurt(run, seen);
      this.hurt.set([...this.hurtState].map(([cell, state]) => ({ cell, geo: nodeGeometry(this.kindAt(cell) as MineBlockId, this.band, state, this.sizes.get(cell)) })));
      for (const cell of this.hurtState.keys()) this.hurt.place(cell, this.nodeMatrix(cell, cols, 1), caveSaltAt(run, cell) ? this.salt.r : 1);
      for (const [id, k] of this.kinds) {
        k.cells = (look.get(id) ?? []).filter((cell) => !this.hurtState.has(cell));
        k.cells.forEach((cell, i) => this.placeNode(k.mesh, i, cell, cols, 1));
        if (id === 'stone') {
          // Pale salt crust. Reset the tint when another stone reuses the same instance.
          k.cells.forEach((cell, i) => k.mesh.setColorAt(i, caveSaltAt(run, cell) ? this.salt : this.white));
          if (k.mesh.instanceColor) k.mesh.instanceColor.needsUpdate = true;
        }
        k.mesh.count = k.cells.length;
        k.mesh.instanceMatrix.needsUpdate = true;
        k.mesh.boundingSphere = null; // a tap measures the cells drawn now, not the first ones
      }
      this.rocks.boundingSphere = null;
      open = caveFloorCells(run, seen);
      this.planRocks(run, seen, avatar, g);
      this.drawRocks(run, seen, g);
    } else {
      const sc = seenCells(run, seen);
      open = sc.open;
      for (const [id, k] of this.kinds) {
        k.cells = sc.solid.get(id as MineBlockId) ?? [];
        k.cells.forEach((cell, i) => this.place(k.mesh, i, cell, cols, cutsView(cell % cols, Math.floor(cell / cols), avatar.x, avatar.z, g) ? CUT_H : WALL_H));
        k.mesh.count = k.cells.length;
        k.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    // M1: the way on past the shown cave: dark floor that sinks into the mist.
    const shownFloor = open.length;
    if (cave) for (const c of this.hint) if (!seen.has(c)) open.push(c);
    // Dug floor: darker where rock stands next to it (soft ambient occlusion at the foot of the walls), a little tone per cell.
    // (A cave floor: only the bedrock rim darkens it; nodes are small.)
    const wallAt = (i: number): boolean => (cave ? isRock(run, i) : !!kinds[i]);
    open.forEach((cell, i) => {
      this.place(this.floor, i, cell, cols, 1);
      const c = cell % cols;
      let walls = 0;
      if (c > 0 && wallAt(cell - 1)) walls++;
      if (c < cols - 1 && wallAt(cell + 1)) walls++;
      if (wallAt(cell - cols)) walls++;
      if (wallAt(cell + cols)) walls++;
      // LOOK 21 DEC point 10: a darker foot where it meets a wall (M1: the floor's colour is the band's own)
      const fl = (0.95 + ((cell * 7) % 5) * 0.025) * (1 - walls * 0.2) * 1.06;
      if (i >= shownFloor) this.floor.setColorAt(i, this.tint.copy(this.ground).multiplyScalar(0.55));
      else this.floor.setColorAt(i, this.tint.copy(this.ground).multiplyScalar(fl));
    });
    if (this.floor.instanceColor) this.floor.instanceColor.needsUpdate = true;
    this.floor.count = open.length;
    this.floor.instanceMatrix.needsUpdate = true;
    // Cracks on blocks being dug (stage by the part dug).
    // DIG + FIGHT FEEL: a crack the rule made at the tap waits (pend) until the pickaxe lands (punch); a lingering rock shows all cracks.
    const byStage: number[][] = [[], [], []];
    const shown = new Map<number, number>();
    const boxed = (cell: number): boolean => !cave || isPocketProp(kinds[cell] || this.lingering.get(cell) || '');
    for (const [cellS, hits] of Object.entries(run.dig ? hitNodes(run.dig) : {})) {
      const cell = Number(cellS);
      const kind = run.dig?.kinds[cell];
      if (!kind || !seen.has(cell)) continue;
      const h = this.pending.get(cell) ?? hits;
      shown.set(cell, h);
      const stage = digHitProgress(h, this.hitsOf(cell, kind)).stage;
      if (stage > 0 && boxed(cell)) byStage[stage - 1]!.push(cell);
    }
    this.shownHits = shown;
    if (cave) for (const cell of this.lingering.keys()) if (seen.has(cell) && boxed(cell)) byStage[2]!.push(cell);
    byStage.forEach((cells, i) => {
      const mesh = this.cracks[i]!;
      const list = cells.slice(0, 64);
      list.forEach((cell, j) => (cave ? this.placeCrack(mesh, j, cell, cols) : this.place(mesh, j, cell, cols, cutsView(cell % cols, Math.floor(cell / cols), avatar.x, avatar.z, g) ? CUT_H : WALL_H)));
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
    });
    // Fallen cave-ins: a heap of rubble.
    const fallen = (run.dig?.hazards ?? []).filter((h) => h.kind !== 'gas' && h.state === 'fallen' && seen.has(h.r * cols + h.c)).slice(0, MAX_HAZARDS);
    let n = 0;
    for (const h of fallen) {
      for (let j = 0; j < 3; j++) {
        this.v.set(h.c + 0.3 + (j % 2) * 0.4, 0.1 + (j === 2 ? 0.14 : 0), h.r + 0.35 + (j === 2 ? 0.2 : 0));
        this.s.setScalar(0.7 + j * 0.15);
        this.m.compose(this.v, this.q, this.s);
        this.rubble.setMatrixAt(n++, this.m);
      }
    }
    this.rubble.count = n;
    this.rubble.instanceMatrix.needsUpdate = true;
    this.portal.visible = !cave && seen.has(run.map.exit.r * cols + run.map.exit.c);
    // The ladder: shown once its rock is broken (it pops in on the first frame it is open; a resumed visit shows it at once).
    const open2 = cave && ladderOpen(run) && seen.has(run.map.exit.r * cols + run.map.exit.c);
    if (open2 && this.ladderAge === null) {
      this.ladderAge = this.ladderFresh ? 0 : LADDER_POP_S;
      this.ladderFresh = false;
    }
    this.ladder.parts.visible = open2;
  }

  /**
   * Cave mode: what stands where, judged when the avatar, the view or the cave changed (drawRocks then moves everything there). WALLS 17 DEC: the
   * shown bedrock next to the cave is the wall. M1 22 DEC: behind it the ROCK MASS fills the screen (massCells) and sinks into the mist.
   */
  private planRocks(run: DungeonRun, seen: ReadonlySet<number>, avatar: { x: number; z: number }, g: { x: number; z: number }): void {
    const { cols, rows } = run.map;
    this.rims = rimCells(run, seen);
    const rims = new Set(this.rims);
    this.low = lowRocks(run, new Set([...rims, ...this.inWall.keys()]), avatar.x, avatar.z, g);
    // Off the map counts as rock too.
    const cellOf = (c: number, r: number): number => (c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c);
    const hinted = new Set(this.hint);
    const isCave = (c: number, r: number): boolean => {
      const i = cellOf(c, r);
      return i >= 0 && !isRock(run, i) && (seen.has(i) || hinted.has(i));
    };
    const cellsOut = massCells(avatar.x, avatar.z, g, (c, r) => isCave(c, r) || rims.has(cellOf(c, r)), isCave);
    const rocks = boulders(cellsOut, avatar.x, avatar.z, g);
    const shows = (b: Boulder): boolean => inView(b.x - avatar.x, b.z - avatar.z, g, this.half, PAD_VIEW);
    this.mounds.plan(rocks.map((b) => [this.moundKey(b), b, true] as const), shows);
    // Here and there something lies or stands on the rock, only where it hides neither cave nor avatar.
    this.features.plan(rockFeatures(rocks, this.band.prop.kinds, isCave, avatar.x, avatar.z, g).map((f) => [f.at.id, f, f.fits] as const), (f) => shows(f.at));
  }

  private readonly moundKey = (b: Boulder): number => b.id * 2 + (b.w > 1.8 ? 1 : 0);

  /** One frame of the rock on its way to the plan: a wall piece, a boulder or a thing on it goes down into the ground and comes up out of it. */
  private drawRocks(run: DungeonRun, seen: ReadonlySet<number>, g: { x: number; z: number }): void {
    const { cols, rows } = run.map;
    const kinds = run.dig?.kinds ?? [];
    const now = performance.now();
    const dtS = Math.min(1 / 30, (now - this.easeAt) / 1000); // a hitch never makes a rock jump
    this.easeK = 1 - Math.exp(-dtS / EASE_S);
    this.easeAt = now;
    this.easing = false;
    this.rise.begin();
    const first = this.up.size === 0;
    const sink = (cell: number, up: number): number => (1 - up) * (rockFull(cell) - ROCK_LOW_H);
    /** What is fixed to a wall goes the last bit deeper, so nothing of it is left on the low rock. */
    const hung = (cell: number, up: number): number => sink(cell, up) + 0.5 * (1 - up) ** 2;
    const stand = (cell: number): number => {
      const x = (cell % cols) + 0.5 - this.lastAvatar.x;
      const z = Math.floor(cell / cols) + 0.5 - this.lastAvatar.z;
      const up = this.rise.step(cell, !this.low.has(cell), dtS, first || this.up.has(cell) || !inView(x, z, g, this.half, PAD_VIEW) ? undefined : 0);
      this.up.set(cell, up);
      return up;
    };
    let n = 0;
    let t = 0;
    for (const cell of this.rims) {
      if (n >= this.rocks.instanceMatrix.count) break;
      const up = stand(cell);
      const x = (cell % cols) + 0.5;
      const z = Math.floor(cell / cols) + 0.5;
      const w = 1.02 + cellHash(cell, 23) * 0.06;
      // A quarter turn each, so no two stretches of wall look alike.
      this.q.setFromAxisAngle(UP, Math.floor(cellHash(cell, 26) * 4) * (Math.PI / 2));
      this.m.compose(this.v.set(x, -0.03 - sink(cell, up), z), this.q, this.s.set(w, rockFull(cell), w));
      this.rocks.setMatrixAt(n, this.m);
      this.rocks.setColorAt(n++, this.tint.setScalar(0.88 + cellHash(cell, 24) * 0.18));
      const face = up > 0 && rockTimber(cell) ? rockFace(run, cell) : -1;
      if (face >= 0 && t < this.timbers.instanceMatrix.count) {
        this.q.setFromAxisAngle(UP, FACE_YAW[face]!);
        // A frame spans the wall; ribs, crystals and shards stand at its foot, each its own size.
        const k = this.band.decor === 'timber' ? rockFull(cell) * 0.82 : 1.1 + cellHash(cell, 25) * 0.5;
        this.m.compose(this.v.set(x, -0.03 - hung(cell, up), z), this.q, this.s.set(1, k, 1));
        this.timberAt[t] = cell;
        this.timbers.setMatrixAt(t++, this.m);
      }
    }
    this.q.identity();
    // M3: ore in the wall: the wall stands on behind it (half as deep, at the back of the cell), so it reads as rock with a vein, never a gap.
    this.wallRocks.clear();
    for (const w of this.inWall.values()) {
      if (n >= this.rocks.instanceMatrix.count) break;
      const y = -0.03 - sink(w.cell, stand(w.cell));
      this.m.compose(this.v.set((w.cell % cols) + 0.5 - w.dc * 0.24, y, Math.floor(w.cell / cols) + 0.5 - w.dr * 0.24), this.q, this.s.set(w.dc !== 0 ? 0.58 : 1.05, rockFull(w.cell), w.dr !== 0 ? 0.58 : 1.05));
      this.rocks.setMatrixAt(n, this.m);
      this.wallRocks.set(n, w.cell);
      this.rocks.setColorAt(n++, this.tint.setScalar(1));
    }
    this.rocks.count = n;
    this.timbers.count = t;
    this.timbers.boundingSphere = null; // a tap measures what is drawn now
    let k = 0;
    this.mounds.each(dtS, (b, up, key) => {
      if (k >= MASS_MAX) return;
      const h = this.ease(key, b.h);
      this.q.setFromAxisAngle(UP, cellHash(b.id, 40) * Math.PI * 2);
      this.m.compose(this.v.set(b.x, -0.05 - (1 - up) * (h + 0.1), b.z), this.q, this.s.set(b.w, h, b.w));
      this.mass.setMatrixAt(k, this.m);
      // THE CALM RING (29 Dec): one stone, a step darker than the cave wall, hardly a difference from boulder to boulder.
      this.mass.setColorAt(k++, this.tint.setRGB(0.86, 0.92, 1.04).multiplyScalar(0.66 + cellHash(b.id, 41) * 0.08));
    });
    let lamps = 0;
    const counts = PROP_KINDS.map(() => 0);
    this.features.each(dtS, (f, up) => {
      const b = f.at;
      const kind = PROP_KINDS.indexOf(f.kind);
      if (counts[kind]! >= MAX_PROPS) return;
      const top = this.shownH.get(this.moundKey(b)) ?? b.h;
      // It sinks into the rock when its room goes (moved down, never squashed), and with its boulder into the ground.
      const y = top - 0.1 - (1 - up) * (ROCK_PROP_H[f.kind] * f.size + top + 0.1);
      this.q.setFromAxisAngle(UP, (cellHash(b.id, 45) - 0.5) * (f.kind === 'beams' ? 1.2 : 6) + (f.kind === 'beams' ? Math.PI / 4 : 0));
      this.m.compose(this.v.set(b.x, y, b.z), this.q, this.s.setScalar(f.size));
      this.props[kind]!.setMatrixAt(counts[kind]!++, this.m);
      this.q.identity();
      if (f.kind === 'lamp' && lamps < MAX_PROPS) {
        this.m.compose(this.v.set(b.x, y + 0.12, b.z), this.q, this.s.setScalar(1.3 * up));
        this.lampGlow.setMatrixAt(lamps++, this.m);
      }
    });
    this.q.identity();
    this.mass.count = k;
    this.crevice.position.set(this.lastAvatar.x, run.dig?.water ? WATER_BED : -0.06, this.lastAvatar.z);
    this.props.forEach((mesh, i) => {
      mesh.count = counts[i]!;
      mesh.instanceMatrix.needsUpdate = true;
    });
    this.lampGlow.count = lamps;
    this.lampGlow.instanceMatrix.needsUpdate = true;
    // The vein runs on: flecks of its ore in the tall wall beside each standing node of a lode.
    let f = 0;
    for (const cell of lodeGlowCells(run, seen, MAX_FLECKS)) {
      const c = cell % cols;
      const r = Math.floor(cell / cols);
      for (const [dc, dr, yaw] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]] as const) {
        const wall = c + dc < 0 || r + dr < 0 || c + dc >= cols || r + dr >= rows ? -1 : (r + dr) * cols + c + dc;
        const up = this.up.get(wall) ?? 0;
        if (f >= MAX_FLECKS || wall < 0 || !isRock(run, wall) || up <= 0) continue;
        this.q.setFromAxisAngle(UP, yaw);
        this.m.compose(this.v.set(c + dc + 0.5, 0.35 - hung(wall, up), r + dr + 0.5), this.q, this.s.set(1.2, 1.3, 1));
        this.flecks.setMatrixAt(f, this.m);
        this.flecks.setColorAt(f++, this.tint.set(fleckColour(kinds[cell] as MineBlockId)));
      }
    }
    // M3: the vein climbs the wall above its ore (a heart in double measure).
    for (const w of this.inWall.values()) {
      const up = this.up.get(w.cell) ?? 0;
      if (up <= 0) continue;
      this.q.setFromAxisAngle(UP, Math.atan2(w.dc, w.dr));
      for (const [y, size] of w.heart ? [[0.55, 1.5], [1.0, 1.2]] : [[0.75, 1.25]]) {
        if (f >= MAX_FLECKS) break;
        this.m.compose(this.v.set((w.cell % cols) + 0.5 - w.dc * 0.44, y! - hung(w.cell, up), Math.floor(w.cell / cols) + 0.5 - w.dr * 0.44), this.q, this.s.set(size!, size!, 1));
        this.flecks.setMatrixAt(f, this.m);
        this.flecks.setColorAt(f++, this.tint.set(fleckColour(kinds[w.cell] as MineBlockId)));
      }
    }
    this.q.identity();
    this.flecks.count = f;
    for (const mesh of [this.rocks, this.timbers, this.mass, this.flecks]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** The ladder rock broke just now (event ladder_found): the ladder pops in with a soft light. */
  revealLadder(): void {
    this.ladderFresh = true;
    if (this.ladder.parts.visible) this.ladderAge = 0;
  }
  private ladderFresh = false;

  /** The nodes with cracks now. A crack the rule made at the tap waits for the pickaxe (pend); a broken one keeps its last look until it bursts (linger). */
  private findHurt(run: DungeonRun, seen: ReadonlySet<number>): Map<number, 1 | 2> {
    const out = new Map<number, 1 | 2>();
    const add = (cell: number, kind: MineBlockId | undefined | '' | null, hits: number): void => {
      if (!kind || kind === 'bedrock' || isPocketProp(kind) || !seen.has(cell) || run.dig?.finds?.[cell]?.kind === 'cap') return;
      const state = nodeState(hits, this.hitsOf(cell, kind));
      if (state > 0) out.set(cell, state as 1 | 2);
    };
    for (const [cell, hits] of Object.entries(run.dig ? hitNodes(run.dig) : {})) add(Number(cell), run.dig!.kinds[Number(cell)], this.pending.get(Number(cell)) ?? hits);
    for (const [cell, kind] of this.lingering) if (!run.dig?.kinds[cell]) add(cell, kind, this.lingerHits.get(cell) ?? 0);
    return out;
  }

  /** What stands on a cell now, as it is drawn: a crumbled node its old ore, a broken one what it was until the pickaxe lands. */
  private kindAt(cell: number): MineBlockId | '' {
    return this.ghosts.get(cell) || this.run?.dig?.kinds[cell] || this.lingering.get(cell) || '';
  }
  /** The mesh a cell is drawn in. */
  private meshAt(cell: number): { mesh: THREE.InstancedMesh; cells: number[] } | undefined {
    const kind = this.kindAt(cell);
    return kind ? this.kinds.get(this.lookKey(cell, kind)) : undefined;
  }
  private lookKey(cell: number, kind: MineBlockId): LookKey {
    const size = isSizedOre(kind) ? this.sizes.get(cell) : undefined;
    return size ? `${size}:${kind}` : kind;
  }
  /** The hits the node on a cell takes (or took, while a broken one still stands: linger). */
  private hitsOf(cell: number, kind: MineBlockId): number {
    const d = this.run?.dig;
    if (d?.kinds[cell]) return nodeHits(d, cell, this.run?.player.pickFit);
    const kinds: MineBlockId[] = [];
    kinds[cell] = kind;
    return nodeHits({ kinds, sizes: d?.sizes, hearts: this.sizes.get(cell) === 'heart' ? [{ cell, kind, vein: [], trail: [] }] : [] }, cell);
  }

  /** VEIN HEARTS: the rest of a vein whose heart was taken: it keeps its look (hold) until its turn, then it is stone (crumble). */
  hold(cells: readonly number[], kind: MineBlockId): void {
    for (const c of cells) this.ghosts.set(c, kind);
    this.key = '';
  }
  crumble(cell: number): void {
    if (!this.ghosts.delete(cell)) return;
    this.key = '';
    this.punches.set(cell, { age: 0, progress: 0.6 });
  }

  private placeNode(mesh: THREE.InstancedMesh, i: number, cell: number, cols: number, sq: number): void {
    mesh.setMatrixAt(i, isPocketProp(mesh.userData.kind as string) ? this.propMatrix(mesh.userData.kind as string, cell, cols, sq) : this.nodeMatrix(cell, cols, sq));
  }

  /** MINE LANTERN 20 DEC: a model stands true; the chest faces south, a lantern turns a little per cell. */
  private propMatrix(kind: string, cell: number, cols: number, sq: number): THREE.Matrix4 {
    this.v.set((cell % cols) + 0.5, 0, Math.floor(cell / cols) + 0.5);
    this.q.setFromAxisAngle(UP, kind === 'hollow_chest' ? 0 : (cellHash(cell, 1) - 0.5) * 0.8);
    const wide = 1 + (1 - sq) * 0.4;
    this.m.compose(this.v, this.q, this.s.set(wide, sq, wide));
    this.q.identity();
    return this.m;
  }

  /** A node at its own size (nodeLook), never stretched; sq squashes it for a moment (the punch). */
  private nodeMatrix(cell: number, cols: number, sq: number): THREE.Matrix4 {
    const kind = this.kindAt(cell);
    const wall = this.inWall.get(cell);
    const n = nodeLook(cell, isOreKind(kind), wall);
    this.v.set((cell % cols) + 0.5 + (wall?.dc ?? 0) * 0.14, 0, Math.floor(cell / cols) + 0.5 + (wall?.dr ?? 0) * 0.14);
    this.q.setFromAxisAngle(UP, n.yaw);
    const wide = (1 + (1 - sq) * 0.6) * n.scale;
    this.m.compose(this.v, this.q, this.s.set(wide, n.scale * sq, wide));
    this.q.identity();
    return this.m;
  }

  /** A crack box over a model of the lantern ring. */
  private placeCrack(mesh: THREE.InstancedMesh, i: number, cell: number, cols: number): void {
    const kind = this.run?.dig?.kinds[cell] || this.lingering.get(cell) || '';
    this.place(mesh, i, cell, cols, pocketPropH(kind) * 1.05, kind === 'hollow_chest' ? 0.8 : 0.5);
  }

  private place(mesh: THREE.InstancedMesh, i: number, cell: number, cols: number, h: number, sxz = 1): void {
    this.v.set((cell % cols) + 0.5, 0, Math.floor(cell / cols) + 0.5);
    this.s.set(sxz, h, sxz);
    this.m.compose(this.v, this.q, this.s);
    mesh.setMatrixAt(i, this.m);
  }

  /** DIG + FIGHT FEEL: the rule hit this cell at the tap; its new crack waits until punch() (the pickaxe's impact). */
  pend(cell: number): void {
    if (!this.pending.has(cell)) this.pending.set(cell, this.shownHits.get(cell) ?? 0);
  }

  /** The camera's rotation, so the glint stars face the player (called every frame before update). */
  setView(q: THREE.Quaternion): void {
    this.viewQ.copy(q);
  }

  /** A block was hit (the pickaxe lands): the squash with its hold, the flash, the new crack. True when a new crack stage opened. */
  punch(cell: number, progress = 0): boolean {
    this.punches.set(cell, { age: 0, progress });
    const before = this.pending.get(cell);
    if (before === undefined) return false;
    this.pending.delete(cell);
    this.key = '';
    const kind = this.run?.dig?.kinds[cell];
    const now = this.run?.dig && hitNodes(this.run.dig)[cell];
    if (!kind || now === undefined) return false;
    const total = this.hitsOf(cell, kind);
    return digHitProgress(now, total).stage > digHitProgress(before, total).stage;
  }

  /** MINE 10 Dec: cells whose node the rule broke but that stay drawn until the pickaxe's impact (cell -> kind). */
  private readonly lingering = new Map<number, MineBlockId>();
  /** The hits a lingering node was last drawn with. */
  private readonly lingerHits = new Map<number, number>();

  /** Keeps a broken node standing (until unlinger): the break lands with the strike, not before it. */
  linger(cell: number, kind: MineBlockId): void {
    this.lingering.set(cell, kind);
    this.lingerHits.set(cell, this.shownHits.get(cell) ?? 0);
    this.key = '';
  }

  /** The strike landed: the node goes (the caller bursts it). */
  unlinger(cell: number): void {
    if (this.lingering.delete(cell)) this.key = '';
  }

  /** The look height of a node (world units; for effects on its top). */
  nodeTop(cell: number): number {
    const kind = this.kindAt(cell);
    if (this.cave && kind && isPocketProp(kind)) return pocketPropH(kind);
    return this.cave ? nodeLook(cell, isOreKind(kind)).scale * nodeHeight(kind && kind !== 'bedrock' ? kind : 'stone', this.band, this.sizes.get(cell)) : WALL_H;
  }

  /** The cell of the drawn block under a ray (null = none). */
  pick(ray: THREE.Raycaster): number | null {
    const meshes = [...this.kinds.values()].filter((k) => k.mesh.count > 0).map((k) => k.mesh);
    if (this.hurt.mesh.visible) meshes.push(this.hurt.mesh as unknown as THREE.InstancedMesh);
    const hit = ray.intersectObjects<THREE.Mesh>(meshes, false)[0];
    // M3: a tap on the wall over a vein's ore is a tap on that ore.
    const rock = this.wallRocks.size > 0 ? ray.intersectObject(this.rocks, false)[0] : undefined;
    const inWall = rock?.instanceId !== undefined && (!hit || rock.distance < hit.distance) ? this.wallRocks.get(rock.instanceId) : undefined;
    if (inWall !== undefined) return inWall;
    if (hit?.object === this.hurt.mesh) return this.hurt.cellAt(hit.faceIndex ?? 0);
    if (!hit || hit.instanceId === undefined) return null;
    return this.kinds.get(hit.object.userData.kind as LookKey)?.cells[hit.instanceId] ?? null;
  }

  /** The solid wall rock under a ray (null = none, or something you can dig is in front of it): this rock never breaks. */
  pickWall(ray: THREE.Raycaster): number | null {
    const hit = this.cave ? ray.intersectObject(this.rocks, false)[0] : undefined;
    return hit?.instanceId === undefined ? null : this.rims[hit.instanceId] ?? null; // drawRocks lays the rims first, then the wall behind ore
  }

  /** 1 JAN: the wall cell whose frame, rib or crystals are under a ray (null = none): they look like ore but belong to the wall. */
  pickWallPiece(ray: THREE.Raycaster): number | null {
    const hit = this.cave && this.timbers.count > 0 ? ray.intersectObject(this.timbers, false)[0] : undefined;
    return hit?.instanceId === undefined ? null : this.timberAt[hit.instanceId] ?? null;
  }

  /** Per frame: punches, glints, the cave-in tell, the portal's pulse (near = 0..1 from runPortalHint), the cave lights near the avatar. */
  update(dtS: number, t: number, avatar: { x: number; z: number }, near: number): void {
    const run = this.run;
    if (!run) return;
    const cols = run.map.cols;
    const reduced = reducedMotion();
    for (const [cell, p] of this.punches) {
      const next = p.age + dtS * 1000;
      const k = this.meshAt(cell);
      const i = k ? k.cells.indexOf(cell) : -1;
      if (k && i >= 0) {
        const sq = punchSquash(next, p.progress, reduced);
        if (this.cave) this.placeNode(k.mesh, i, cell, cols, sq);
        else {
          const cut = cutsView(cell % cols, Math.floor(cell / cols), this.lastAvatar.x, this.lastAvatar.z, this.lastG);
          this.place(k.mesh, i, cell, cols, (cut ? CUT_H : WALL_H) * sq, 1 + (1 - sq) * 0.6);
        }
        k.mesh.setColorAt(i, next < PUNCH_FLASH_MS ? this.flash : caveSaltAt(run, cell) ? this.salt : this.white);
        k.mesh.instanceMatrix.needsUpdate = true;
        if (k.mesh.instanceColor) k.mesh.instanceColor.needsUpdate = true;
      }
      if (this.cave && this.hurt.has(cell)) this.hurt.place(cell, this.nodeMatrix(cell, cols, punchSquash(next, p.progress, reduced)), next < PUNCH_FLASH_MS ? 2 : caveSaltAt(run, cell) ? this.salt.r : 1);
      if (next >= PUNCH_MS) this.punches.delete(cell);
      else p.age = next;
    }
    // The rare blocks near the avatar glint (the Ore sense radius is in the rule).
    const glint = glintingCells(run).filter((c) => this.seen.has(c)).slice(0, MAX_GLINTS - 1);
    // RT3: today's seam sparkles too (seen nodes still standing), in the glints left over (one stays free for the ladder).
    if (this.cave) glint.push(...seamGlintCells(run, this.seen, MAX_GLINTS - 1 - glint.length).filter((c) => !glint.includes(c)));
    // VEIN HEARTS: a heart glints from afar.
    const heartNow = (run.dig?.hearts ?? []).map((h) => h.cell).filter((c) => this.seen.has(c));
    for (const c of heartNow) if (glint.length < MAX_GLINTS - 1 && !glint.includes(c)) glint.push(c);
    // MINE CAVES: while the ladder hint is on, the ladder rock glints too (bigger, slower), until it breaks.
    let ladderGlint = -1;
    if (this.cave && run.dig?.ladder != null) {
      const hint = ladderHintAfterGuardian(run);
      const lc = run.dig.ladder;
      this.beam.visible = hint?.showArrow === true;
      if (hint?.showArrow && run.dig.kinds[lc] && this.seen.has(lc)) {
        ladderGlint = lc;
        glint.push(lc);
      }
    }
    glint.forEach((cell, i) => {
      // A twinkle: the star flares up and shrinks almost to nothing (each cell its own phase), turning a little as it flares.
      const ph = Math.sin(t * (cell === ladderGlint ? 2.6 : 3.4) + cell * 1.7);
      const tw = Math.max(0, ph) ** 2;
      const top = this.nodeTop(cell) * 1.05;
      this.v.set((cell % cols) + 0.3 + 0.4 * ((cell * 7) % 3) / 2, top + 0.12, Math.floor(cell / cols) + 0.7);
      this.spinQ.setFromAxisAngle(FWD, tw * 0.6);
      this.q.copy(this.viewQ).multiply(this.spinQ);
      this.s.setScalar((0.05 + tw * 1.1) * (cell === ladderGlint ? 1.5 : 1));
      this.m.compose(this.v, this.q, this.s);
      this.glints.setMatrixAt(i, this.m);
    });
    this.q.identity();
    this.glints.count = glint.length;
    this.glints.instanceMatrix.needsUpdate = true;
    // GP3-8: the lode veins glow softly in their ore colour (a slow pulse, only nodes still standing and seen).
    const lode = this.cave ? [...heartNow, ...lodeGlowCells(run, this.seen, MAX_LODE_GLOW)].filter((c, i, all) => all.indexOf(c) === i).slice(0, MAX_LODE_GLOW) : [];
    // M3 + M4: ore in the wall and glowing caps light the floor too.
    for (const cell of this.inWall.keys()) if (lode.length < MAX_LODE_GLOW) lode.push(cell);
    for (const [key, find] of Object.entries(run.dig?.finds ?? {})) if (find.kind === 'cap' && this.seen.has(Number(key)) && lode.length < MAX_LODE_GLOW) lode.push(Number(key));
    // MINE LANTERN 20 DEC: a burning lantern of the ring throws the same warm pool on the floor round its foot (butter, its look's top).
    if (this.cave) for (const cell of this.kinds.get('lantern_lit')?.cells ?? []) if (lode.length < MAX_LODE_GLOW + MAX_RING_GLOW) lode.push(cell);
    lode.forEach((cell, i) => {
      const side = this.inWall.get(cell);
      this.v.set((cell % cols) + 0.5 + (side?.dc ?? 0) * 0.6, 0.025, Math.floor(cell / cols) + 0.5 + (side?.dr ?? 0) * 0.6);
      this.s.setScalar((side ? 1.15 : heartNow.includes(cell) ? 1.45 : 0.9) + 0.1 * Math.sin(t * 2 + cell));
      this.m.compose(this.v, this.q, this.s);
      this.lodes.setMatrixAt(i, this.m);
      this.lodes.setColorAt(i, this.tint.set(hex(capColour(run.dig!.finds?.[cell]?.cap) ?? mineBlockLook(run.dig!.kinds[cell] as MineBlockId).detail)));
    });
    this.lodes.count = lode.length;
    this.lodes.instanceMatrix.needsUpdate = true;
    if (this.lodes.instanceColor) this.lodes.instanceColor.needsUpdate = true;
    // The cave-in tell: the tile flashes while it cracks.
    const cracking = (run.dig?.hazards ?? []).filter((h) => h.kind !== 'gas' && h.state === 'cracking').slice(0, MAX_HAZARDS);
    cracking.forEach((h, i) => {
      // MINE 10 Dec: the crack spreads from the middle and beats faster as the fall nears (the tell reads as a countdown).
      const k = 1 - Math.min(1, h.crackMs / DIG_CAVEIN_TELL_MS);
      this.v.set(h.c + 0.5, 0.03, h.r + 0.5);
      this.s.setScalar((0.55 + 0.45 * k) * (0.9 + 0.1 * Math.sin(t * (18 + 40 * k))));
      this.m.compose(this.v, this.q, this.s);
      this.tells.setMatrixAt(i, this.m);
    });
    this.tells.count = cracking.length;
    this.tells.instanceMatrix.needsUpdate = true;
    // M3: a loose roof shows from the start: cracks over the whole tile under it.
    let loose = 0;
    for (const h of run.dig?.hazards ?? []) {
      if (!h.loose || h.state === 'fallen' || loose >= MAX_HAZARDS) continue;
      this.m.compose(this.v.set(h.c + 0.5, 0.035, h.r + 0.5), this.q, this.s.setScalar(1.05));
      this.looseTiles.setMatrixAt(loose++, this.m);
    }
    this.looseTiles.count = loose;
    if (loose > 0) this.looseTiles.instanceMatrix.needsUpdate = true;
    // The ladder pops in (scale and light), the warm pool follows the avatar.
    if (this.cave) {
      this.pool.position.set(avatar.x, 0.01, avatar.z);
      this.pool.scale.setScalar(5.2 + Math.sin(t * 1.3) * 0.15);
      if (this.ladderAge !== null && this.ladder.parts.visible) {
        this.ladderAge = Math.min(LADDER_POP_S, this.ladderAge + dtS);
        const k = this.ladderAge / LADDER_POP_S;
        const e = 1 - (1 - k) * (1 - k);
        this.ladder.parts.scale.set(1, 0.3 + 0.7 * e, 1);
        this.ladder.light.intensity = 2.6 * e * (0.93 + 0.07 * Math.sin(t * 4));
      } else this.ladder.light.intensity = 0;
    }
    // The portal hums: brighter and faster the nearer the avatar is.
    const pulse = 0.5 + 0.5 * Math.sin(t * (2 + near * 4));
    this.portalGlow.emissiveIntensity = 1.2 + pulse * (0.6 + near);
    this.portalLight.intensity = 2.2 + pulse * 1.5 + near * 2;
    this.portalRing.scale.setScalar(1 + pulse * 0.25);
    // The nearest lit caves get the real lights.
    const near3 = [...this.caves].sort((a, b) => Math.hypot(a.x - avatar.x, a.z - avatar.z) - Math.hypot(b.x - avatar.x, b.z - avatar.z)).slice(0, CAVE_LIGHTS);
    this.lights.forEach((l, i) => {
      const c = near3[i];
      l.intensity = c ? c.intensity * (0.92 + 0.08 * Math.sin(t * 1.7 + i)) : 0;
      if (!c) return;
      l.color.set(c.color);
      l.distance = c.range;
      l.position.set(c.x, 1.6, c.z);
    });
  }

  /** Draw calls of the map (for the perf check). */
  calls(): number {
    const rocks = [this.rocks, this.mass, ...this.props, this.lampGlow].filter((m) => m.count > 0).length + (this.crevice.visible ? 1 : 0) + (this.timbers.count > 0 ? 1 : 0) + (this.flecks.count > 0 ? 1 : 0) + (this.beam.visible ? 1 : 0) + this.trail.calls();
    return [...this.kinds.values()].filter((k) => k.mesh.count > 0).length + (this.floor.count > 0 ? 1 : 0) + (this.hurt.mesh.visible ? 1 : 0) + this.cracks.filter((c) => c.count > 0).length + rocks + (this.ladder.parts.visible ? 3 : 0);
  }
}
