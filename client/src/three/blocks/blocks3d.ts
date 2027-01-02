// 3D blocks layer: every block of Room.blocks (stacks of up to BLOCK_STACK_MAX) as INSTANCED boxes: ONE InstancedMesh per block LOOK
// (blocks that look the same share it, and its texture and materials), one crack overlay mesh per crack stage, one twinkle mesh for the
// rarity effect. set(room, now) rewrites only the groups whose instances changed; cracks heal by themselves (the layer re-reads them at
// the next heal time). Punch squash + flash, break chips. Draws only: rules are in shared/.
import * as THREE from 'three';
import { BLOCK_CRACK_STAGES, type PaletteName, type Room } from '@pixel-hotel/shared';
import { hex, mat } from '../kit.ts';
import { settleOffset } from '../core/particles3d.ts';
import { BLOCK_H, BLOCK_W, blockInstances, blockY, groupBy, isTopOfStack, nextHealAt, stairYaw, toyBox, type BlockInstance } from './blockLayout.ts';
import { blockLook, type BlockLook } from './blockLooks.ts';
import { crackTexture, lookFaces } from './blockTextures.ts';
import { roomTone } from './heightReads.ts';
import { landingGeometry, stairGeometry } from './stairGeo.ts';
import { shapeGeometry, type ShapeKind } from './shapeGeo.ts';
import { TOY_SHAPE_KINDS, gemShapeCached, gemShapeOf, type GemShapeKind } from './gemShapes.ts';
import { RareBlocks3d } from './rareBlocks3d.ts';
import { faceTiles } from './faceVariants.ts';
import { sidePick, streamPick } from '../realm/realmMeshCore.ts';
import { addGemShimmer, addStream, updateGemShimmer } from './gemShimmer3d.ts';
import { HEARTS, JEWEL_LIGHT_SHARE } from './gemHearts.ts';
import { findMaterial, findModel } from './findModels3d.ts';
import { doorSwing, flameFlicker, toyBodyMaterial, toyFlameMaterial, toyModel, type ToyKind } from './toyModels3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { duskGlow } from '../fx/duskGlow.ts';
import { townHour } from '../square/hourGrade.ts';

/** At most this many real point lights from light blocks (lanterns, lava glass); the rest only glow. Always in the scene (a light that
 * comes and goes would recompile every shader), unused ones at intensity 0. */
export const MAX_BLOCK_LIGHTS = 4;
const PUNCH_MS = 140;
/** AF5: a placed block drops 0.12 units, bounces once and rests (R16 pop timing, about 0.2 s). */
const SETTLE_MS = 220;
const CHIP_MS = 520;
/** Twinkle sparks for ultra rare and legendary blocks (at most this many shown). */
const MAX_TWINKLES = 128;

const geo = new THREE.BoxGeometry(BLOCK_W, BLOCK_H, BLOCK_W);
const crackGeo = new THREE.BoxGeometry(BLOCK_W + 0.012, BLOCK_H + 0.012, BLOCK_W + 0.012);
// STYLE 7: stairs blocks share the look's materials on a stepped mesh (one instanced mesh per look + shape).
const stairGeo = stairGeometry();
const landingGeo = landingGeometry();
const stairCrackGeo = stairGeometry(0.012);
const STAIRS = '|stairs';
/** D16: the group key suffix of a fence, slab or pane ('|fence' ...): one instanced mesh per look + shape, like the stairs. */
const SHAPED = /\|(fence|trellis|slab|pane|post)$/;
/** B1 (21 Dec): the group key suffix of an ultra rare / legendary cube: its gem shape (gemShapes.ts; a topper only on the top of a stack). */
const GEM_SHAPED = /\|gem-(bevel|framed|well|bell|cushion|bollard|padlock)$/;
const shapeSuffix = (b: BlockInstance, open = true): string => {
  if (b.stairs) return STAIRS;
  if (b.shape) return `|${b.shape}`;
  const gem = gemShapeOf(b.id, open);
  return gem ? `|gem-${gem}` : '';
};
/** DB-3: the group key prefix of the tap toys (one instanced REAL model per toy kind, blocks/toyModels3d.ts). */
const TOY = 'toy:';
/** FARM 19 DEC B: the group key prefix of a placed wild find with nothing on top (one instanced find model per kind, blocks/findModels3d.ts). */
const FIND = 'find:';
/** DB-3: the door's hinge swing (open or shut), ms. */
const DOOR_SWING_MS = 260;
/** DB-3: at most this many campfire flames are drawn (one instanced mesh). */
const MAX_FLAMES = 32;
const OPEN_DOOR_X = toyBox({ toy: 'door', open: true }).ox;
const UP = new THREE.Vector3(0, 1, 0);
const chipGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
const twinkleGeo = new THREE.OctahedronGeometry(0.05, 0);

/** The group key suffix of tidestone by its place in the stack: one stream from lip to foot. */
const STREAM = '|stream-';
const STREAMED = /\|stream-([123])$/;
const lookMats = new Map<string, THREE.MeshStandardMaterial[]>();
/** I2 (D27): every glowing look material (userData.glow = its look's full glow), dimmed by day by BlockLayer3d.setDusk. */
const glowMats: THREE.MeshStandardMaterial[] = [];
/** The full intensity of a block point light (a lantern, lava glass, a campfire) at night. */
const BLOCK_LIGHT = 2.2;
/** I2: how often the dusk share is read again (ms of the API clock). */
const DUSK_EVERY_MS = 1000;
const glowAt = (m: THREE.Material, dusk: number): number => (m.userData.glow as number) * Math.max(dusk, m.userData.day as number);
/** `part` = tidestone's place in its stack (streamPick), else 0. */
function materialsOf(look: BlockLook, part = 0): THREE.MeshStandardMaterial[] {
  const cacheKey = part ? `${look.key}${STREAM}${part}` : look.key;
  const had = lookMats.get(cacheKey);
  if (had) return had;
  const f = lookFaces(look);
  const make = (map: THREE.Texture, glowMap?: THREE.Texture): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ map, roughness: 1 - look.shine * 0.7, metalness: look.pattern === 'metal' ? 0.2 : 0 });
    if (look.opacity < 1) {
      m.transparent = true;
      m.opacity = look.opacity;
      // SH4: see-through glass writes no depth, so a pane behind a pane (and anything behind the glass) always shows through. One look is
      // one colour at one opacity, so the blend of its panes does not depend on their draw order.
      if (look.pattern === 'glass' || look.gem) m.depthWrite = false;
    }
    if (look.glow > 0) {
      m.emissive = new THREE.Color('#ffffff');
      m.emissiveMap = glowMap ?? map; // MORE BLOCKS 10 DEC: a glowOnly look glows only in its light colours
      m.userData.glow = look.rarity === 'radiant' ? Math.max(0.9, look.glow) : look.glow;
      // a precious block is a light of its own: the day dims it less than a lamp
      m.userData.day = look.rarity === 'radiant' ? 0.85 : look.rarity === 'twinkle' ? 0.55 : 0;
      m.emissiveIntensity = glowAt(m, duskNow);
      glowMats.push(m);
    }
    // GEM BLOCKS 19 DEC: a rare+ gem look's light band (gemShimmer3d.ts; no-op for every other look)
    addGemShimmer(m, look, lookMats.size, glowMap);
    return m;
  };
  const top = make(f.top, f.glowTop);
  // NO COPIES (faceVariants.ts): the sides that touch at a corner wear another face (a draw call per side either way: the same count)
  const list = f.sides ?? [{ map: f.side, glow: f.glowSide }];
  const stream = look.pattern === 'tide';
  const used = new Map<number, THREE.MeshStandardMaterial>();
  const side = (face: number): THREE.MeshStandardMaterial => {
    const i = stream ? part % list.length : sidePick(list.length, 0, 0, 0, face);
    let m = used.get(i);
    if (!m) {
      used.set(i, (m = make(list[i]!.map, list[i]!.glow)));
      if (stream) addStream(m);
    }
    return m;
  };
  // BoxGeometry groups: +x, -x, +y (top), -y, +z, -z.
  const out = [side(0), side(1), top, side(3), side(4), side(5)];
  lookMats.set(cacheKey, out);
  return out;
}

/** I2: the dusk share the newest layer applied (new materials start at it). */
let duskNow = 1;

/** GEM BLOCKS 19 DEC: the six face materials of a look (the dev gem gallery shows looks that no block wears yet). */
export function lookMaterials(look: BlockLook): THREE.MeshStandardMaterial[] {
  return materialsOf(look);
}

/** SEED TREES 9 DEC: the side material of a block id (the ripe seed tree carries small copies of its real block). */
export function blockSideMaterial(id: string): THREE.MeshStandardMaterial {
  return materialsOf(blockLook(id))[0]!;
}

interface IdMesh {
  mesh: THREE.InstancedMesh;
  key: string;
  items: BlockInstance[];
}

interface Chip {
  mesh: THREE.Mesh;
  v: THREE.Vector3;
  age: number;
  /** A punch chip: lives shorter. */
  small?: boolean;
}

export class BlockLayer3d {
  readonly group = new THREE.Group();
  private readonly ids = new Map<string, IdMesh>();
  private readonly crackMeshes = new Map<string, IdMesh>();
  private readonly lights: THREE.PointLight[] = [];
  private room: Room | null = null;
  private healAt: number | null = null;
  private readonly punches = new Map<string, number>();
  private readonly settles = new Map<string, number>();
  /** The y offset the next write() adds (the settle bounce of the one top block being drawn). */
  private yOff = 0;
  private readonly chips: Chip[] = [];
  private readonly chipPool: THREE.Mesh[] = [];
  private readonly chipMats = new Map<PaletteName, THREE.MeshStandardMaterial>();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly qTurn = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly white = new THREE.Color(1, 1, 1);
  private readonly flash = new THREE.Color(1.9, 1.9, 1.9);

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    for (let i = 0; i < MAX_BLOCK_LIGHTS; i++) {
      const l = new THREE.PointLight(hex('orange'), 0, 3.2, 1.6);
      this.lights.push(l);
      this.group.add(l);
    }
    this.rares = new RareBlocks3d(this.group, BLOCK_W);
    this.twinkle = new THREE.InstancedMesh(twinkleGeo, mat('butter', 2), MAX_TWINKLES);
    this.twinkle.count = 0;
    this.twinkle.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.twinkle.frustumCulled = false;
    this.group.add(this.twinkle);
  }

  private readonly twinkle: THREE.InstancedMesh;
  /** RARE BLOCKS (owner 7 Dec, blocks/rareBlockFx.ts): emblems, pulse, aura, motes and break sparks of the rare+ blocks. */
  private readonly rares: RareBlocks3d;
  /** The top blocks with a twinkle rarity (ultra rare, legendary). */
  private sparkly: BlockInstance[] = [];

  /** Shows the blocks of this room at `now` (the API clock). Only changed look groups are rewritten. */
  set(room: Room, now: number): void {
    this.room = room;
    this.healAt = nextHealAt(room, now);
    const list = blockInstances(room, now);
    const lookOf = new Map<string, BlockLook>();
    for (const b of list) if (!lookOf.has(b.id)) lookOf.set(b.id, blockLook(b.id));
    this.noteDoors(room, list);
    const byLook = groupBy(list, (b) => (b.toy ? TOY + b.toy : b.find ? FIND + b.id : lookOf.get(b.id)!.key + (lookOf.get(b.id)!.pattern === 'tide' ? this.streamSuffix(b, list) : shapeSuffix(b, isTopOfStack(room, b)))));
    const looks = new Map([...lookOf.values()].map((l) => [l.key, l]));
    this.apply(this.ids, byLook, (key) => {
      if (key.startsWith(TOY)) return { geo: toyModel(key.slice(TOY.length) as ToyKind).body, mat: toyBodyMaterial(), shadow: true };
      if (key.startsWith(FIND)) return { geo: findModel(key.slice(FIND.length)) ?? geo, mat: findMaterial(key.slice(FIND.length)), shadow: true };
      const gemmed = GEM_SHAPED.exec(key);
      if (gemmed) return { geo: gemShapeCached(gemmed[1] as GemShapeKind), mat: materialsOf(looks.get(key.slice(0, gemmed.index))!), shadow: true };
      const streamed = STREAMED.exec(key);
      if (streamed) return { geo, mat: materialsOf(looks.get(key.slice(0, streamed.index))!, Number(streamed[1])), shadow: true };
      const stairs = key.endsWith(STAIRS);
      const shaped = SHAPED.exec(key);
      if (shaped) return { geo: shapeGeometry(shaped[1] as ShapeKind), mat: materialsOf(looks.get(key.slice(0, shaped.index))!), shadow: true };
      const look = looks.get(stairs ? key.slice(0, -STAIRS.length) : key)!;
      const steps = look.pattern === 'landing' ? landingGeo : stairGeo;
      return { geo: stairs ? steps : geo, mat: materialsOf(look), shadow: true };
    }, true);
    this.sparkly = list.filter((b) => isTopOfStack(room, b) && ['twinkle', 'radiant'].includes(lookOf.get(b.id)!.rarity)).slice(0, MAX_TWINKLES);
    this.twinkle.count = this.sparkly.length;
    // DB-3: a toy is a small model, not a cube: no cube-face emblems on it (the campfire's own flame and light are its rare look).
    this.rares.set(list.filter((b) => !b.toy && !b.find && !TOY_SHAPE_KINDS.has(gemShapeOf(b.id, isTopOfStack(room, b)) as GemShapeKind)).map((b) => ({ id: b.id, x: b.c + 0.5, y: blockY(b.level), z: b.r + 0.5, open: isTopOfStack(room, b) })));
    this.fires = list.filter((b) => b.toy === 'campfire').slice(0, MAX_FLAMES);
    this.writeFlames(0);
    this.apply(this.crackMeshes, groupBy(list.filter((b) => b.crack > 0 && !b.find), (b) => `${b.crack}${shapeSuffix(b)}`), (key) => ({
      geo: key.endsWith(STAIRS) ? stairCrackGeo : SHAPED.test(key) ? shapeGeometry(SHAPED.exec(key)![1] as ShapeKind, 0.012) : GEM_SHAPED.test(key) ? gemShapeCached(GEM_SHAPED.exec(key)![1] as GemShapeKind, 0.012, true) : crackGeo,
      mat: new THREE.MeshBasicMaterial({ map: crackTexture(Math.min(BLOCK_CRACK_STAGES - 1, parseInt(key, 10))), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      shadow: false,
    }));
    // Point lights for the first few light blocks; JEWEL HEARTS 19 DEC: a pool light left over goes to a jewel heart (its own colour, softer).
    // The pool stays MAX_BLOCK_LIGHTS lights (always in the scene): a jewel never adds a light.
    const hearted = list.filter((b) => !lookOf.get(b.id)!.light && lookOf.get(b.id)!.heart && isTopOfStack(room, b));
    const lit = [...list.filter((b) => lookOf.get(b.id)!.light), ...hearted].slice(0, MAX_BLOCK_LIGHTS);
    this.lights.forEach((l, i) => {
      const b = lit[i];
      const heart = b ? lookOf.get(b.id)!.heart : null;
      l.userData.k = heart && !lookOf.get(b!.id)!.light ? JEWEL_LIGHT_SHARE : 1;
      l.intensity = b ? BLOCK_LIGHT * this.dusk * (l.userData.k as number) : 0;
      l.userData.fire = b?.toy === 'campfire';
      if (!b) return;
      l.color.set(hex(heart && l.userData.k !== 1 ? HEARTS[heart].light : lookOf.get(b.id)!.detail));
      l.position.set(b.c + 0.5, blockY(b.level) + BLOCK_H * 0.6, b.r + 0.5);
    });
  }

  private streamSuffix(b: BlockInstance, list: readonly BlockInstance[]): string {
    const same = (d: number): boolean => list.some((o) => o.id === b.id && o.c === b.c && o.r === b.r && o.level === b.level + d);
    const part = streamPick(same(1), same(-1));
    return part ? `${STREAM}${part}` : '';
  }

  /** Height reads (heightReads.ts): the tone of a block by its stack level, with a small jitter per block. Shared scratch colour. */
  private tint(b: BlockInstance): THREE.Color {
    return this.tone.setScalar(roomTone(b.level, b.c, b.r));
  }

  private readonly tone = new THREE.Color();

  private apply<K>(meshes: Map<K, IdMesh>, groups: Map<K, { key: string; items: BlockInstance[] }>, make: (k: K) => { geo: THREE.BufferGeometry; mat: THREE.Material | THREE.Material[]; shadow: boolean }, tinted = false): void {
    for (const [k, g] of groups) {
      let im = meshes.get(k);
      if (im && im.key === g.key) {
        im.items = g.items;
        continue;
      }
      if (!im || im.mesh.instanceMatrix.count < g.items.length) {
        const cap = Math.max(16, 2 ** Math.ceil(Math.log2(g.items.length)));
        const made = make(k);
        const mesh = new THREE.InstancedMesh(made.geo, im ? im.mesh.material : made.mat, cap);
        mesh.castShadow = made.shadow;
        mesh.receiveShadow = true;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.userData.blockKey = k;
        for (let i = 0; i < cap; i++) mesh.setColorAt(i, this.white); // a colour buffer from the start (the punch flash), all white
        if (im) this.group.remove(im.mesh);
        this.group.add(mesh);
        im = { mesh, key: '', items: [] };
        meshes.set(k, im);
      }
      im.key = g.key;
      im.items = g.items;
      g.items.forEach((b, i) => {
        this.write(im!.mesh, i, b, 1, 1);
        if (tinted) im!.mesh.setColorAt(i, this.tint(b));
      });
      if (tinted && im.mesh.instanceColor) im.mesh.instanceColor.needsUpdate = true;
      im.mesh.count = g.items.length;
      im.mesh.instanceMatrix.needsUpdate = true;
      im.mesh.computeBoundingSphere();
    }
    for (const [k, im] of meshes) {
      if (groups.has(k)) continue;
      im.mesh.count = 0;
      im.key = '';
      im.items = [];
    }
  }

  private write(mesh: THREE.InstancedMesh, i: number, b: BlockInstance, sy: number, sxz: number): void {
    this.matrixOf(b, sy, sxz);
    mesh.setMatrixAt(i, this.m);
  }

  /** The instance matrix of a block into this.m. */
  private matrixOf(b: BlockInstance, sy: number, sxz: number): void {
    // D7: a tap toy has its own box in the cell (toyBox); a rolling ball is drawn behind its new cell (rolls) until it arrives.
    // DB-3: a door turns about its hinge between shut (the middle) and open (against the west side): doorSwing.
    const t = b.toy ? toyBox(b) : null;
    const roll = b.toy === 'ball' ? this.rollOffset(b.c, b.r) : null;
    const door = b.toy === 'door' ? doorSwing(this.doorU(b), OPEN_DOOR_X) : null;
    const ox = door ? door.x : t ? t.ox : 0;
    const oz = door ? door.z : t ? t.oz : 0;
    const ty = t ? t.sy : 1;
    this.v.set(b.c + 0.5 + ox * BLOCK_W + (roll ? roll.x : 0), blockY(b.level) + (BLOCK_H * sy * ty) / 2 + this.yOff, b.r + 0.5 + oz * BLOCK_W + (roll ? roll.z : 0));
    this.s.set(sxz * (t ? t.sx : 1), sy * ty, sxz * (t ? t.sz : 1));
    if (b.stairs || b.shape) this.qTurn.setFromAxisAngle(UP, stairYaw(b.facing)); // D16: a fence / pane turns by its axis
    else if (roll) this.qTurn.setFromAxisAngle(this.rollAxis.set(roll.az, 0, -roll.ax), roll.spin);
    else if (door) this.qTurn.setFromAxisAngle(UP, door.yaw);
    else if (!b.toy && b.id !== 'tidestone' && faceTiles(b.id, 'side')) this.qTurn.setFromAxisAngle(UP, ((b.c + b.r * 2 + b.level) & 3) * (Math.PI / 2)); // its own turn, so a row shows other faces
    else this.qTurn.identity();
    this.m.compose(this.v, this.qTurn, this.s);
  }

  // ---- DB-3: door swings and campfire flames ----
  private roomId: number | null = null;
  /** The open state each door had at the last set() (cell,level key), to start a swing when it changes. */
  private readonly doorOpen = new Map<string, boolean>();
  /** Doors swinging now: age (ms) and the state they swing to. */
  private readonly swings = new Map<string, { age: number; open: boolean }>();
  private fires: BlockInstance[] = [];
  /** D19: the campfire cells now (audio3d.campfire: the crackle loop follows the nearest one). */
  fireCells(): readonly { c: number; r: number }[] {
    return this.fires;
  }
  private flames: THREE.InstancedMesh | null = null;
  private readonly flick = new THREE.Matrix4();

  /** Starts a swing for every door whose open state changed since the last set() of the same room. */
  private noteDoors(room: Room, list: readonly BlockInstance[]): void {
    if (room.id !== this.roomId) {
      this.roomId = room.id;
      this.doorOpen.clear();
      this.swings.clear();
    }
    const seen = new Set<string>();
    for (const b of list) {
      if (b.toy !== 'door') continue;
      const k = `${b.c},${b.r},${b.level}`;
      const open = b.open === true;
      const was = this.doorOpen.get(k);
      if (was !== undefined && was !== open && !prefersReducedMotion()) this.swings.set(k, { age: 0, open });
      this.doorOpen.set(k, open);
      seen.add(k);
    }
    for (const k of [...this.doorOpen.keys()]) if (!seen.has(k)) (this.doorOpen.delete(k), this.swings.delete(k));
  }

  /** 0 = shut .. 1 = open, eased while the door swings. */
  private doorU(b: BlockInstance): number {
    const w = this.swings.get(`${b.c},${b.r},${b.level}`);
    if (!w) return b.open ? 1 : 0;
    const k = Math.min(1, w.age / DOOR_SWING_MS);
    const e = 1 - (1 - k) ** 3; // ease out: a push, then it slows against its stop
    return w.open ? e : 1 - e;
  }

  /** The campfire flames: each over its fire's body, flickering about the flame's foot (still with reduced motion). */
  private writeFlames(t: number): void {
    const model = toyModel('campfire');
    if (!model.flame || !model.flameBase) return;
    if (!this.flames) {
      if (!this.fires.length) return;
      this.flames = new THREE.InstancedMesh(model.flame, toyFlameMaterial(), MAX_FLAMES);
      this.flames.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.flames.frustumCulled = false;
      this.flames.raycast = () => {};
      this.group.add(this.flames);
    }
    const still = t === 0 || prefersReducedMotion();
    const base = model.flameBase;
    this.fires.forEach((b, i) => {
      this.matrixOf(b, 1, 1);
      const f = still ? { sx: 1, sy: 1, sz: 1 } : flameFlicker(t, b.c * 1.3 + b.r * 2.1);
      this.flick.makeTranslation(base.x, base.y, base.z).multiply(this.flickS.makeScale(f.sx, f.sy, f.sz)).multiply(this.flickT.makeTranslation(-base.x, -base.y, -base.z));
      this.m.multiply(this.flick);
      this.flames!.setMatrixAt(i, this.m);
    });
    this.flames.count = this.fires.length;
    this.flames.instanceMatrix.needsUpdate = true;
  }

  private readonly flickS = new THREE.Matrix4();
  private readonly flickT = new THREE.Matrix4();

  private readonly rolls = new Map<string, { dx: number; dz: number; age: number; ms: number }>();
  private readonly rollAxis = new THREE.Vector3();

  /** D7 KICK BALL: the ball now resting in (toC, toR) came from (fromC, fromR): it is drawn rolling (easing out, spinning) over `ms`. */
  roll(fromC: number, fromR: number, toC: number, toR: number, ms: number): void {
    if (fromC === toC && fromR === toR) return;
    this.rolls.set(`${toC},${toR}`, { dx: fromC - toC, dz: fromR - toR, age: 0, ms: Math.max(1, ms) });
  }

  /** D7: where a rolling ball is drawn now (offset from its cell in units), its roll direction (unit) and its spin angle; null = at rest. */
  private rollOffset(c: number, r: number): { x: number; z: number; ax: number; az: number; spin: number } | null {
    const k = this.rolls.get(`${c},${r}`);
    if (!k) return null;
    const u = Math.min(1, k.age / k.ms);
    const rem = (1 - u) ** 2; // ease out: fast off the foot, slowing to a stop
    const len = Math.hypot(k.dx, k.dz);
    // Rolling without slipping: the angle = the distance gone over the ball's radius (half its drawn size).
    return { x: k.dx * rem, z: k.dz * rem, ax: -k.dx / len, az: -k.dz / len, spin: (len * (1 - rem)) / (0.31 * BLOCK_W) };
  }

  /** AF5: the top block of this cell was just placed: it settles (a small drop and one bounce). */
  settle(c: number, r: number): void {
    this.settles.set(`${c},${r}`, 0);
  }

  /** The top block of a cell was hit: a short squash and a white flash; with `id` and where the avatar stands (cell units) a few chips fly off the hit face. */
  punch(c: number, r: number, id?: string, from?: { x: number; z: number }, level = 0): void {
    this.punches.set(`${c},${r}`, 0);
    if (!id || !from) return;
    // The hit face = the side toward the avatar (dominant axis).
    const dx = from.x - (c + 0.5);
    const dz = from.z - (r + 0.5);
    const nx = Math.abs(dx) >= Math.abs(dz) ? Math.sign(dx) || 1 : 0;
    const nz = nx === 0 ? Math.sign(dz) || 1 : 0;
    const look = blockLook(id);
    for (let i = 0; i < 4; i++) {
      const side = (i % 2 ? 1 : -1) * (0.1 + 0.08 * i);
      const mesh = this.takeChip(i % 2 ? look.base : look.detail);
      mesh.position.set(c + 0.5 + nx * 0.5 + (nz !== 0 ? side : 0), blockY(level) + BLOCK_H * (0.35 + 0.15 * (i % 3)), r + 0.5 + nz * 0.5 + (nx !== 0 ? side : 0));
      mesh.scale.setScalar(0.6);
      this.chips.push({ mesh, v: new THREE.Vector3(nx * (0.9 + 0.3 * i) + side, 1.4 + (i % 2) * 0.6, nz * (0.9 + 0.3 * i) + side), age: 0, small: true });
      this.group.add(mesh);
    }
  }

  /** W-B5 rollback: the predicted squash of a punch the API refused is dropped (its chips are a few harmless puffs). */
  unpunch(c: number, r: number): void {
    this.punches.delete(`${c},${r}`);
  }

  /** A block broke here: chips in its colours fly out (from the top of the stack that was). */
  breakFx(c: number, r: number, id: string, level = 0): void {
    this.rares.burst(c + 0.5, blockY(level), r + 0.5, id);
    const look = blockLook(id);
    for (let i = 0; i < 10; i++) {
      const mesh = this.takeChip(i % 3 ? look.base : look.detail);
      mesh.position.set(c + 0.5, blockY(level) + BLOCK_H / 2, r + 0.5);
      mesh.scale.setScalar(1);
      const a = (i / 10) * Math.PI * 2;
      this.chips.push({ mesh, v: new THREE.Vector3(Math.cos(a) * 1.6, 2.6 + (i % 4) * 0.5, Math.sin(a) * 1.6), age: 0 });
      this.group.add(mesh);
    }
  }

  /** A chip mesh from the pool (a material per colour, shared: nothing is made or disposed per chip). */
  private takeChip(color: PaletteName): THREE.Mesh {
    let m = this.chipMats.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: hex(color), roughness: 1 });
      this.chipMats.set(color, m);
    }
    const mesh = this.chipPool.pop() ?? new THREE.Mesh(chipGeo, m);
    mesh.material = m;
    mesh.rotation.set(0, 0, 0);
    return mesh;
  }

  /** The cell (and stack level) of the block under a ray, or null. */
  pick(ray: THREE.Raycaster): (BlockInstance & { distance: number }) | null {
    const meshes = [...this.ids.values()].filter((im) => im.mesh.count > 0).map((im) => im.mesh);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit || hit.instanceId === undefined) return null;
    const im = this.ids.get(hit.object.userData.blockKey as string);
    const block = im?.items[hit.instanceId];
    return block ? { ...block, distance: hit.distance } : null;
  }

  /** I2 GLOWING BLOCKS SWITCH ON AT DUSK (fx/duskGlow.ts): the glow share now (DUSK_GLOW_DAY by day .. 1 from dusk to dawn). */
  private dusk = 1;
  private duskAt = -Infinity;
  /** The local hour the dusk share follows (the town clock; null = no clock = full glow). Swappable for tests. */
  hourOf: () => number | null = townHour;

  /** I2: sets the glow share of every glowing block material and every block light (1 = full, as before the clock). */
  setDusk(share: number): void {
    this.dusk = share;
    duskNow = share;
    for (const m of glowMats) m.emissiveIntensity = glowAt(m, share);
    for (const l of this.lights) if (l.intensity > 0) l.intensity = BLOCK_LIGHT * share * ((l.userData.k as number | undefined) ?? 1);
  }

  /** I2: the glow share now (tests, preview). */
  duskShare(): number {
    return this.dusk;
  }

  update(dtS: number, now: number): void {
    if (now - this.duskAt >= DUSK_EVERY_MS || now < this.duskAt) {
      this.duskAt = now;
      const share = duskGlow(this.hourOf());
      if (share !== this.dusk) this.setDusk(share);
    }
    if (this.room && this.healAt !== null && now >= this.healAt) this.set(this.room, now);
    this.rares.update(dtS, now / 1000, null, false, prefersReducedMotion());
    updateGemShimmer(now / 1000, prefersReducedMotion());
    for (const [key, age] of this.punches) {
      const next = age + dtS * 1000;
      const [c, r] = key.split(',').map(Number) as [number, number];
      for (const im of this.ids.values()) {
        const top = im.items.reduce((best, b, i) => (b.c === c && b.r === r && (best < 0 || b.level > im.items[best]!.level) ? i : best), -1);
        if (top < 0) continue;
        const k = Math.min(1, next / PUNCH_MS);
        const squash = Math.sin(k * Math.PI);
        this.write(im.mesh, top, im.items[top]!, 1 - squash * 0.1, 1 + squash * 0.05);
        im.mesh.setColorAt(top, k < 1 ? this.flash.clone().lerp(this.tint(im.items[top]!), k) : this.tint(im.items[top]!));
        im.mesh.instanceMatrix.needsUpdate = true;
        if (im.mesh.instanceColor) im.mesh.instanceColor.needsUpdate = true;
      }
      if (next >= PUNCH_MS) this.punches.delete(key);
      else this.punches.set(key, next);
    }
    for (const [key, age] of this.settles) {
      const next = age + dtS * 1000;
      const [c, r] = key.split(',').map(Number) as [number, number];
      const k = Math.min(1, next / SETTLE_MS);
      this.yOff = settleOffset(k);
      for (const im of this.ids.values()) {
        const top = im.items.reduce((best, b, i) => (b.c === c && b.r === r && (best < 0 || b.level > im.items[best]!.level) ? i : best), -1);
        if (top < 0) continue;
        this.write(im.mesh, top, im.items[top]!, 1, 1);
        im.mesh.instanceMatrix.needsUpdate = true;
      }
      this.yOff = 0;
      if (next >= SETTLE_MS) this.settles.delete(key);
      else this.settles.set(key, next);
    }
    // D7: rolling balls slide (and spin) into their cell; the last frame writes them at rest.
    for (const [key, k] of this.rolls) {
      k.age += dtS * 1000;
      const done = k.age >= k.ms;
      if (done) this.rolls.delete(key);
      const [c, r] = key.split(',').map(Number) as [number, number];
      for (const im of this.ids.values()) {
        const i = im.items.findIndex((b) => b.c === c && b.r === r && b.toy === 'ball');
        if (i < 0) continue;
        this.write(im.mesh, i, im.items[i]!, 1, 1);
        im.mesh.instanceMatrix.needsUpdate = true;
        im.mesh.computeBoundingSphere();
      }
    }
    // DB-3: swinging doors turn on their hinge; the last frame writes them at rest.
    for (const [key, w] of this.swings) {
      w.age += dtS * 1000;
      if (w.age >= DOOR_SWING_MS) this.swings.delete(key);
      const [c, r, level] = key.split(',').map(Number) as [number, number, number];
      const im = this.ids.get(TOY + 'door');
      const i = im ? im.items.findIndex((b) => b.c === c && b.r === r && b.level === level) : -1;
      if (!im || i < 0) continue;
      this.write(im.mesh, i, im.items[i]!, 1, 1);
      im.mesh.instanceMatrix.needsUpdate = true;
      im.mesh.computeBoundingSphere();
    }
    // DB-3: campfire flames flicker and their light breathes (nothing with reduced motion).
    if (this.fires.length && !prefersReducedMotion()) {
      const t = now / 1000;
      this.writeFlames(t);
      for (const l of this.lights) if (l.userData.fire && l.intensity > 0) l.intensity = BLOCK_LIGHT * this.dusk * (1 + (flameFlicker(t, l.position.x * 1.3 + l.position.z * 2.1).sy - 1) * 1.2);
    }
    // Rarity twinkle: one spark per sparkly top block, blinking at its own phase over a top corner.
    if (this.sparkly.length > 0) {
      const t = now / 1000;
      this.sparkly.forEach((b, i) => {
        const ph = (b.c * 1.7 + b.r * 2.3) % 6.28;
        const k = Math.max(0, Math.sin(t * 2.2 + ph));
        const corner = Math.floor(t * 0.35 + ph) % 4;
        this.v.set(b.c + 0.5 + (corner % 2 ? 0.32 : -0.32), blockY(b.level + 1) + 0.08 + k * 0.08, b.r + 0.5 + (corner > 1 ? 0.32 : -0.32));
        this.s.setScalar(0.2 + k * k);
        this.m.compose(this.v, this.q, this.s);
        this.twinkle.setMatrixAt(i, this.m);
      });
      this.twinkle.instanceMatrix.needsUpdate = true;
    }
    for (let i = this.chips.length - 1; i >= 0; i--) {
      const ch = this.chips[i]!;
      ch.age += dtS * 1000;
      ch.v.y -= 9 * dtS;
      ch.mesh.position.addScaledVector(ch.v, dtS);
      ch.mesh.rotation.x += dtS * 9;
      if (ch.mesh.position.y < 0.04) {
        ch.mesh.position.y = 0.04;
        ch.v.multiplyScalar(0.4);
      }
      const life = ch.small ? CHIP_MS * 0.7 : CHIP_MS;
      ch.mesh.scale.setScalar(Math.max(0.01, (ch.small ? 0.6 : 1) * (1 - ch.age / life)));
      if (ch.age >= life) {
        this.group.remove(ch.mesh);
        this.chipPool.push(ch.mesh);
        this.chips.splice(i, 1);
      }
    }
  }

  /** Draw calls and instances (the preview shows them). */
  stats(): { calls: number; blocks: number } {
    let calls = 0;
    let blocks = 0;
    for (const im of this.ids.values()) if (im.mesh.count > 0) (calls += Array.isArray(im.mesh.material) ? im.mesh.material.length : 1, blocks += im.mesh.count);
    if (this.flames && this.flames.count > 0) calls += 1;
    for (const im of this.crackMeshes.values()) if (im.mesh.count > 0) calls += 1;
    return { calls, blocks };
  }
}
