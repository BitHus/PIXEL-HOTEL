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
import { stairGeometry } from './stairGeo.ts';
import { RareBlocks3d } from './rareBlocks3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';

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
const stairCrackGeo = stairGeometry(0.012);
const STAIRS = '|stairs';
const UP = new THREE.Vector3(0, 1, 0);
const chipGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
const twinkleGeo = new THREE.OctahedronGeometry(0.05, 0);

const lookMats = new Map<string, THREE.MeshStandardMaterial[]>();
function materialsOf(look: BlockLook): THREE.MeshStandardMaterial[] {
  const had = lookMats.get(look.key);
  if (had) return had;
  const f = lookFaces(look);
  const make = (map: THREE.Texture, glowMap?: THREE.Texture): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ map, roughness: 1 - look.shine * 0.7, metalness: look.pattern === 'metal' ? 0.6 : 0 });
    if (look.opacity < 1) {
      m.transparent = true;
      m.opacity = look.opacity;
      // SH4: see-through glass writes no depth, so a pane behind a pane (and anything behind the glass) always shows through. One look is
      // one colour at one opacity, so the blend of its panes does not depend on their draw order.
      if (look.pattern === 'glass') m.depthWrite = false;
    }
    if (look.glow > 0) {
      m.emissive = new THREE.Color('#ffffff');
      m.emissiveMap = glowMap ?? map; // MORE BLOCKS 10 DEC: a glowOnly look glows only in its light colours
      m.emissiveIntensity = look.glow;
    }
    return m;
  };
  const side = make(f.side, f.glowSide);
  const top = make(f.top, f.glowTop);
  // BoxGeometry groups: +x, -x, +y (top), -y, +z, -z.
  const out = [side, side, top, side, side, side];
  lookMats.set(look.key, out);
  return out;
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
    const byLook = groupBy(list, (b) => lookOf.get(b.id)!.key + (b.stairs ? STAIRS : ''));
    const looks = new Map([...lookOf.values()].map((l) => [l.key, l]));
    this.apply(this.ids, byLook, (key) => {
      const stairs = key.endsWith(STAIRS);
      return { geo: stairs ? stairGeo : geo, mat: materialsOf(looks.get(stairs ? key.slice(0, -STAIRS.length) : key)!), shadow: true };
    }, true);
    this.sparkly = list.filter((b) => isTopOfStack(room, b) && ['twinkle', 'radiant'].includes(lookOf.get(b.id)!.rarity)).slice(0, MAX_TWINKLES);
    this.twinkle.count = this.sparkly.length;
    this.rares.set(list.map((b) => ({ id: b.id, x: b.c + 0.5, y: blockY(b.level), z: b.r + 0.5 })));
    this.apply(this.crackMeshes, groupBy(list.filter((b) => b.crack > 0), (b) => `${b.crack}${b.stairs ? STAIRS : ''}`), (key) => ({
      geo: key.endsWith(STAIRS) ? stairCrackGeo : crackGeo,
      mat: new THREE.MeshBasicMaterial({ map: crackTexture(Math.min(BLOCK_CRACK_STAGES - 1, parseInt(key, 10))), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      shadow: false,
    }));
    // Point lights for the first few light blocks.
    const lit = list.filter((b) => lookOf.get(b.id)!.light).slice(0, MAX_BLOCK_LIGHTS);
    this.lights.forEach((l, i) => {
      const b = lit[i];
      l.intensity = b ? 2.2 : 0;
      if (!b) return;
      l.color.set(hex(lookOf.get(b.id)!.detail));
      l.position.set(b.c + 0.5, blockY(b.level) + BLOCK_H * 0.6, b.r + 0.5);
    });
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
    // D7: a tap toy has its own box in the cell (toyBox); a rolling ball is drawn behind its new cell (rolls) until it arrives.
    const t = b.toy ? toyBox(b) : null;
    const roll = b.toy === 'ball' ? this.rollOffset(b.c, b.r) : null;
    const ty = t ? t.sy : 1;
    this.v.set(b.c + 0.5 + (t ? t.ox * BLOCK_W : 0) + (roll ? roll.x : 0), blockY(b.level) + (BLOCK_H * sy * ty) / 2 + this.yOff, b.r + 0.5 + (t ? t.oz * BLOCK_W : 0) + (roll ? roll.z : 0));
    this.s.set(sxz * (t ? t.sx : 1), sy * ty, sxz * (t ? t.sz : 1));
    if (b.stairs) this.qTurn.setFromAxisAngle(UP, stairYaw(b.facing));
    else if (roll) this.qTurn.setFromAxisAngle(this.rollAxis.set(roll.az, 0, -roll.ax), roll.spin);
    else this.qTurn.identity();
    this.m.compose(this.v, this.qTurn, this.s);
    mesh.setMatrixAt(i, this.m);
  }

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
  pick(ray: THREE.Raycaster): BlockInstance | null {
    const meshes = [...this.ids.values()].filter((im) => im.mesh.count > 0).map((im) => im.mesh);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit || hit.instanceId === undefined) return null;
    const im = this.ids.get(hit.object.userData.blockKey as string);
    return im?.items[hit.instanceId] ?? null;
  }

  update(dtS: number, now: number): void {
    if (this.room && this.healAt !== null && now >= this.healAt) this.set(this.room, now);
    this.rares.update(dtS, now / 1000, null, false, prefersReducedMotion());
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
    for (const im of this.ids.values()) if (im.mesh.count > 0) (calls += 6, blocks += im.mesh.count);
    for (const im of this.crackMeshes.values()) if (im.mesh.count > 0) calls += 1;
    return { calls, blocks };
  }
}
