// C5 CRYPT RUNE GATE in 3D (rules: shared/src/dungeon/runeGate.ts; this file only draws): the floor's rune keys, so they read through
// the dark from afar (the keys are the floor's goal, so they show before the fog reveals their block). A key walked over leaves
// (crypt3d plays the pillar and the float).
// LOOK (artist 18 Dec): a small carved WAYSTONE: a dark stepped plinth, a squat stone post with a pyramid cap (flat shaded, lit from
// the top-left like the walls), a glowing cyan rune cut into each of its four faces, a cyan crystal turning above the cap, a faint
// light column and a pulsing ring on the floor. Every part is merged into ONE stone mesh + ONE glow mesh per key (vertex colours),
// Endesga 32 colours only (kit hex).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DUNGEON_BLOCK, type DungeonRun, type RuneKey } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

const U = DUNGEON_BLOCK;
const COLUMN_OPACITY = 0.14;
const RING_OPACITY = 0.6;
/** The crystal's rest height above the floor (blocks). */
const CRYSTAL_Y = 0.86;

/** Paints a geometry one flat colour (vertex colours) so the parts merge into one mesh. */
function paint(g: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(colour);
  const a = new Float32Array(n.attributes.position!.count * 3);
  for (let i = 0; i < a.length; i += 3) {
    a[i] = c.r;
    a[i + 1] = c.g;
    a[i + 2] = c.b;
  }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  n.deleteAttribute('uv');
  return n;
}

/** The stone: plinth (two steps), the post, a collar under the cap, the pyramid cap. Floor y = 0. */
function stoneGeo(): THREE.BufferGeometry {
  const dark = hex('night');
  const mid = hex('dusk');
  const body = hex('steel');
  const lit = hex('silver');
  return mergeGeometries([
    paint(new THREE.BoxGeometry(0.5, 0.06, 0.5).translate(0, 0.03, 0), dark),
    paint(new THREE.BoxGeometry(0.42, 0.06, 0.42).translate(0, 0.09, 0), mid),
    paint(new THREE.BoxGeometry(0.28, 0.4, 0.28).translate(0, 0.32, 0), body),
    paint(new THREE.BoxGeometry(0.32, 0.05, 0.32).translate(0, 0.545, 0), hex('slate')),
    paint(new THREE.ConeGeometry(0.2, 0.14, 4, 1).rotateY(Math.PI / 4).translate(0, 0.64, 0), lit),
  ])!;
}

/** The glowing runes cut into the post's four faces: a made-up glyph (a stem forking upward into two arms, a short bar across its
 *  foot), slightly proud of the face so it never flickers into the stone. */
function glyphGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const face = 0.142;
  for (let k = 0; k < 4; k++) {
    const g = [
      new THREE.BoxGeometry(0.034, 0.24, 0.012).translate(0, 0.31, face),
      new THREE.BoxGeometry(0.034, 0.12, 0.012).rotateZ(0.62).translate(-0.04, 0.39, face),
      new THREE.BoxGeometry(0.034, 0.12, 0.012).rotateZ(-0.62).translate(0.04, 0.39, face),
      new THREE.BoxGeometry(0.12, 0.032, 0.012).translate(0, 0.2, face),
    ];
    for (const p of g) parts.push(p.rotateY((k * Math.PI) / 2));
  }
  return mergeGeometries(parts)!;
}

interface KeyView {
  group: THREE.Group;
  crystal: THREE.Mesh;
  /** The light column and the key's block index: hidden until the fog has revealed that block (no bar floating in the black). */
  column: THREE.Mesh;
  cell: number;
  phase: number;
}

export class Runes3d {
  private readonly root = new THREE.Group();
  private readonly views = new Map<number, KeyView>();
  private readonly stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  private readonly glyphMat = new THREE.MeshBasicMaterial({ color: hex('cyan'), fog: false });
  private readonly crystalMat = new THREE.MeshStandardMaterial({ color: hex('cyan'), emissive: hex('sky'), emissiveIntensity: 1.3, roughness: 0.3, flatShading: true });
  private readonly columnMat = new THREE.MeshBasicMaterial({ color: hex('cyan'), transparent: true, opacity: COLUMN_OPACITY, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly ringMat = new THREE.MeshBasicMaterial({ color: hex('sky'), transparent: true, opacity: RING_OPACITY, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  private readonly stoneGeo = stoneGeo();
  private readonly glyphGeo = glyphGeo();
  private readonly crystalGeo = new THREE.OctahedronGeometry(0.1, 0).scale(0.8, 1.35, 0.8);
  private readonly columnGeo = new THREE.CylinderGeometry(0.12, 0.2, 3, 8, 1, true);
  private readonly ringGeo = new THREE.RingGeometry(0.4, 0.46, 16).rotateX(-Math.PI / 2);
  private floor = -1;

  constructor(scene: THREE.Object3D) {
    scene.add(this.root);
  }

  private add(k: RuneKey, cols: number): void {
    const group = new THREE.Group();
    const stone = new THREE.Mesh(this.stoneGeo, this.stoneMat);
    stone.castShadow = true;
    const glyphs = new THREE.Mesh(this.glyphGeo, this.glyphMat);
    const crystal = new THREE.Mesh(this.crystalGeo, this.crystalMat);
    crystal.position.y = CRYSTAL_Y;
    const column = new THREE.Mesh(this.columnGeo, this.columnMat);
    column.position.y = 2.2;
    column.visible = false;
    const ring = new THREE.Mesh(this.ringGeo, this.ringMat);
    ring.position.y = 0.015;
    ring.renderOrder = 1;
    group.add(stone, glyphs, crystal, column, ring);
    // A hashed quarter turn so a floor's three stones do not all stand the same way (the post is square, the glyph is on every face).
    group.rotation.y = ((k.id * 7) % 4) * (Math.PI / 2) + Math.PI / 4;
    group.position.set(k.x / U, 0, k.y / U);
    this.root.add(group);
    this.views.set(k.id, { group, crystal, column, cell: Math.floor(k.y / U) * cols + Math.floor(k.x / U), phase: k.id * 1.7 });
  }

  /** A new floor: the keys of r.runes (none = nothing drawn). */
  setFloor(r: DungeonRun): void {
    this.clear();
    const s = r.runes?.floor === r.floor ? r.runes : undefined;
    this.floor = r.floor;
    for (const k of s?.items ?? []) this.add(k, r.map.cols);
  }

  clear(): void {
    for (const v of this.views.values()) this.root.remove(v.group);
    this.views.clear();
    this.floor = -1;
  }

  /** The key's floor point (units), or null (for the pick-up pillar). */
  where(id: number): { x: number; z: number } | null {
    const v = this.views.get(id);
    return v ? { x: v.group.position.x, z: v.group.position.z } : null;
  }

  /** Every frame: keys no longer in the run leave; the crystals bob and turn, the glow breathes (still with reduced motion). */
  update(t: number, r: DungeonRun, seen: ReadonlySet<number>, still: boolean): void {
    if (r.floor !== this.floor) this.setFloor(r);
    const left = new Set((r.runes?.floor === r.floor ? r.runes.items : []).map((k) => k.id));
    for (const [id, v] of this.views) {
      if (!left.has(id)) {
        this.root.remove(v.group);
        this.views.delete(id);
        continue;
      }
      v.column.visible = seen.has(v.cell);
      if (still) continue;
      v.crystal.position.y = CRYSTAL_Y + Math.sin(t * 2.4 + v.phase) * 0.05;
      v.crystal.rotation.y = t * 1.3 + v.phase;
    }
    if (still) return;
    const pulse = Math.sin(t * 1.9);
    this.columnMat.opacity = COLUMN_OPACITY + pulse * 0.04;
    this.ringMat.opacity = RING_OPACITY + pulse * 0.15;
    this.glyphMat.color.set(hex('cyan')).multiplyScalar(0.85 + (pulse + 1) * 0.075);
  }
}
