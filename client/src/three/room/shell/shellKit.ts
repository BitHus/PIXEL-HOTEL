// TAVERN LOOK 13 DEC: small helpers for the free ROOM SHELL (docs/PLAN-TAVERN-LOOK-10DEC.md S1-S8). The shell never takes a cell: it
// lives in the wall thickness (at most SHELL_DEPTH into the room), outward through a wall, or high on the wall. Plain palette colours
// only (mat()), so a lite merge folds every part into the wall group's ONE palette batch (no new draw call).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { box, cyl, mat } from '../../kit.ts';
import { houseMaterial, houseVertices } from '../houseMaterial.ts';

/** The most a shell part may stand into the room from a wall's inner face (units; plan S2). */
export const SHELL_DEPTH = 0.3;

/**
 * A wall frame: a group on a wall's inner face line, turned like world.ts wallPiece (local +z = into the room, local +x = along the
 * wall, y up). n = the wall's OUTWARD normal. North wall (0,-1): local x = world x. West wall (-1,0): local x = world -z.
 */
export function wallFrame(parent: THREE.Object3D, nx: number, nz: number, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(-nx, -nz);
  parent.add(g);
  return g;
}

/** A plain (sharp) box: 12 triangles, y = its bottom. Shell parts are small; the round edge of kit.box costs 108 in a lite merge. */
export function slab(p: THREE.Object3D, w: number, h: number, d: number, c: PaletteName | THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  return box(p, w, h, d, c, x, y, z, 0);
}

/** A half disc standing up, facing local +z (an arch top), centre of the straight edge at (x, y, z). */
export function archTop(p: THREE.Object3D, r: number, d: number, c: PaletteName | THREE.Material, x: number, y: number, z: number, sides = 8): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, d, sides, 1, false, -Math.PI / 2, Math.PI);
  const m = new THREE.Mesh(g, typeof c === 'string' ? mat(c) : c);
  // -PI/2 turns the half disc UP (with +PI/2 it hung down under its line: the oven and niche tops were hidden; fixed 13 Dec).
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** A disc facing local +z (a pan, a plate, a barrel end), centre (x, y, z). */
export function disc(p: THREE.Object3D, r: number, d: number, c: PaletteName | THREE.Material, x: number, y: number, z: number, sides = 8): THREE.Mesh {
  const m = cyl(p, r, r, d, c, x, y, z, sides);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}

/** A lump (a sack, a ham, an onion): a 20-face ball (detail 1: 80 faces, soft: a 20-face ham reads as a red gem) squashed to (sx, sy, sz) radii, centre (x, y, z). */
export function lump(p: THREE.Object3D, sx: number, sy: number, sz: number, c: PaletteName, x: number, y: number, z: number, detail = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, detail), mat(c));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** A cord from y0 down to y1 (thin box) at (x, z). */
export function cord(p: THREE.Object3D, x: number, y0: number, y1: number, z: number, c: PaletteName = 'walnut'): void {
  slab(p, 0.025, y0 - y1, 0.025, c, x, y1, z);
}

export interface YieldBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** TAVERN CLUTTER 18 DEC: a FLOOR piece (not a wall item): shelves and the oven give way to it, the hall hearth, vat, sign and cellar plan do not. */
  floor?: boolean;
}

const YIELD_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });

/**
 * WALL ITEMS WIN (plan S3): the shell props that would sit behind a player's wall item (shelves, pans, hams) are CHUNKS of one merged
 * mesh (one draw call for every wall, no shadow). A chunk behind a placed wall item collapses (its vertices fold to one point); it comes back
 * when the item goes. Chunks are built under an unmerged group (userData.dynamic) and finished after the wall's mergeStatic.
 */
export class YieldBatch {
  private readonly chunks: { group: THREE.Group; tag: string }[] = [];
  private ranges: { start: number; count: number; box: YieldBox; tag: string }[] = [];
  private mesh: THREE.Mesh | null = null;
  private rest: Float32Array | null = null;
  private hidden: boolean[] = [];
  private items: readonly YieldBox[] = [];
  private readonly lowered = new Set<string>();

  /** `material` (CELLAR 13 DEC): another vertex-colour material, e.g. unlit for candle tips that glow. */
  constructor(private readonly material: THREE.Material = YIELD_MAT) {}

  /** A new chunk under `frame` (build props into it in the frame's local space); `tag` names its wall (setLowered). */
  chunk(frame: THREE.Object3D, tag = ''): THREE.Group {
    const g = new THREE.Group();
    g.userData.dynamic = true; // the wall's mergeStatic leaves it alone
    frame.add(g);
    this.chunks.push({ group: g, tag });
    return g;
  }

  /** Merges every chunk into ONE vertex-colour mesh under `into` (its space = the world group's at build time) and drops the sources. */
  finish(into: THREE.Object3D): THREE.Mesh | null {
    into.updateMatrixWorld(true);
    const inv = into.matrixWorld.clone().invert();
    const m4 = new THREE.Matrix4();
    const geos: THREE.BufferGeometry[] = [];
    let at = 0;
    for (const { group: ch, tag } of this.chunks) {
      ch.updateWorldMatrix(true, true); // parents too: the wall frame may never have been updated
      const box = new THREE.Box3();
      const start = at;
      ch.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const src = o.geometry as THREE.BufferGeometry;
        const g = src.index ? src.toNonIndexed() : src.clone();
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
        g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
        const n = (g.attributes.position as THREE.BufferAttribute).count;
        const look = o.material as THREE.MeshStandardMaterial;
        const c = look.color;
        const own = look.vertexColors ? (src.index ? src.toNonIndexed() : src).attributes.color : undefined; // craft.ts parts keep their painted wood
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) col.set(own ? [c.r * own.getX(i), c.g * own.getY(i), c.b * own.getZ(i)] : [c.r, c.g, c.b], i * 3);
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.computeBoundingBox();
        box.union(g.boundingBox!);
        geos.push(g);
        at += n;
      });
      ch.removeFromParent();
      if (at > start) this.ranges.push({ start, count: at - start, tag, box: { minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y, minZ: box.min.z, maxZ: box.max.z } });
    }
    this.chunks.length = 0;
    if (!geos.length) return null;
    const merged = mergeGeometries(geos, false)!;
    for (const g of geos) g.dispose();
    this.rest = (merged.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
    this.hidden = this.ranges.map(() => false);
    // DRAW1 22 Dec: the plain chunks wear the house material, so the room batch (roomBatch.ts) can take them.
    const housed = this.material === YIELD_MAT;
    if (housed) houseVertices(merged, YIELD_MAT, true);
    const mesh = new THREE.Mesh(merged, housed ? houseMaterial() : this.material);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.userData.shellYield = true;
    // Taps go through it, so a look at the wall (tavern/panWall3d.ts) asks for what hangs there now.
    mesh.userData.hangs = (): YieldBox[] => this.ranges.filter((r) => !this.items.some((b) => overlaps(r.box, b, 0.04))).map((r) => r.box);
    mesh.raycast = () => {};
    into.add(mesh);
    this.mesh = mesh;
    return mesh;
  }

  /** The chunks' boxes (tests). */
  get boxes(): YieldBox[] {
    return this.ranges.map((r) => r.box);
  }

  /** How many chunks are folded away now (tests). */
  get hiddenCount(): number {
    return this.hidden.filter(Boolean).length;
  }

  /** Hides every chunk whose box meets one of `items` (wall item boxes, same space), shows the rest. Returns how many hide. */
  yieldTo(items: readonly YieldBox[]): number {
    this.items = items;
    this.apply();
    return this.ranges.filter((r) => items.some((b) => overlaps(r.box, b, 0.04))).length;
  }

  /** True when an item of the last yieldTo folds the chunk at this point (world group space) away: what hangs live on it must go too. */
  covered(p: { x: number; y: number }): boolean {
    return this.ranges.some((r) => p.x > r.box.minX && p.x < r.box.maxX && p.y > r.box.minY && p.y < r.box.maxY && r.box.minZ < 0.6 && this.items.some((b) => overlaps(r.box, b, 0.04)));
  }

  /** A wall cut away (S5): its chunks fold away with it instead of standing in the air; they come back when it rises. */
  setLowered(tag: string, low: boolean): void {
    if (low === this.lowered.has(tag)) return;
    if (low) this.lowered.add(tag);
    else this.lowered.delete(tag);
    this.apply();
  }

  private apply(): void {
    if (!this.mesh || !this.rest) return;
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const rest = this.rest;
    let changed = false;
    this.ranges.forEach((r, i) => {
      const hide = this.lowered.has(r.tag) || this.items.some((b) => overlaps(r.box, b, 0.04));
      if (hide === this.hidden[i]) return;
      this.hidden[i] = hide;
      changed = true;
      const a = r.start * 3;
      const b = (r.start + r.count) * 3;
      if (hide) for (let k = a; k < b; k += 3) arr.set([rest[a]!, rest[a + 1]!, rest[a + 2]!], k);
      else arr.set(rest.subarray(a, b), a);
    });
    if (changed) pos.needsUpdate = true;
  }
}


/** How close to a wall line an item's near face must be to count as hanging on it (units). */
export const WALL_REACH = 0.5;

/**
 * T13C-1 (tester 13 Dec C): the along-wall spans of the player's wall items on one wall (world boxes, units). `wall` = which way the wall
 * faces out (north: the line z = `line`, spans in x; west: x = `line`, spans in z; ...), clipped to [from, to]. A box whose near face is
 * within WALL_REACH of the line counts, so a side-wall item close to the corner counts too (better too careful than a sign in the fire).
 */
export function wallSpans(items: readonly YieldBox[], wall: 'north' | 'south' | 'west' | 'east', line: number, from: number, to: number): [number, number][] {
  const out: [number, number][] = [];
  for (const b of items) {
    const near = wall === 'north' ? b.minZ - line : wall === 'south' ? line - b.maxZ : wall === 'west' ? b.minX - line : line - b.maxX;
    const far = wall === 'north' ? line - b.maxZ : wall === 'south' ? b.minZ - line : wall === 'west' ? line - b.maxX : b.minX - line;
    if (near > WALL_REACH || far > WALL_REACH) continue;
    const along = wall === 'north' || wall === 'south' ? [b.minX, b.maxX] : [b.minZ, b.maxZ];
    const s0 = Math.max(from, along[0]!);
    const s1 = Math.min(to, along[1]!);
    if (s1 > s0) out.push([s0, s1]);
  }
  return out;
}

/** True when two boxes overlap by more than `slack` on every axis. */
export function overlaps(a: YieldBox, b: YieldBox, slack = 0): boolean {
  return a.minX < b.maxX - slack && b.minX < a.maxX - slack && a.minY < b.maxY - slack && b.minY < a.maxY - slack && a.minZ < b.maxZ - slack && b.minZ < a.maxZ - slack;
}

/** A warm light pool on the floor (units, strength 0..1, its colour). */
export interface PoolDisc {
  x: number;
  z: number;
  r: number;
  s: number;
  color: THREE.Color;
}

/**
 * TAVERN LOOK 13 DEC slice 2 (plan L1): every pool as ONE flat geometry facing up at y 0.014, for an ADDITIVE white vertex-colour
 * material: the vertex colour is the pool's colour times its strength at the centre and black at the rim (black adds nothing).
 */
export function poolGeometry(spots: readonly PoolDisc[], segments = 20): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (const p of spots) {
    const base = pos.length / 3;
    pos.push(p.x, 0.014, p.z);
    col.push(p.color.r * p.s, p.color.g * p.s, p.color.b * p.s);
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pos.push(p.x + Math.cos(a) * p.r, 0.014, p.z + Math.sin(a) * p.r);
      col.push(0, 0, 0);
    }
    for (let i = 1; i <= segments; i++) idx.push(base, base + i + 1, base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** The additive material for poolGeometry (no depth write, drawn after the floor). */
export function poolMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
}
