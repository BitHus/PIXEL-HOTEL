// C5 CRYPT RUNE GATE in 3D (rules: shared/src/dungeon/runeGate.ts; this file only draws): the floor's rune keys as small standing
// stones with a floating cyan rune and a faint light column, so they read through the dark from afar (the keys are the floor's goal,
// so they show before the fog reveals their block). A key walked over leaves (crypt3d plays the pillar and the float). Placeholder
// shapes: the artist may replace the look.
import * as THREE from 'three';
import { DUNGEON_BLOCK, type DungeonRun, type RuneKey } from '@pixel-hotel/shared';

const U = DUNGEON_BLOCK;
const COLUMN_OPACITY = 0.16;

interface KeyView {
  group: THREE.Group;
  rune: THREE.Mesh;
  phase: number;
}

export class Runes3d {
  private readonly root = new THREE.Group();
  private readonly views = new Map<number, KeyView>();
  private readonly stoneMat = new THREE.MeshStandardMaterial({ color: '#5a6988', roughness: 0.95 });
  private readonly runeMat = new THREE.MeshStandardMaterial({ color: '#2ce8f5', emissive: '#0095e9', emissiveIntensity: 1.4, roughness: 0.3 });
  private readonly columnMat = new THREE.MeshBasicMaterial({ color: '#2ce8f5', transparent: true, opacity: COLUMN_OPACITY, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly stoneGeo = new THREE.BoxGeometry(0.34, 0.46, 0.2);
  private readonly runeGeo = new THREE.OctahedronGeometry(0.13);
  private readonly columnGeo = new THREE.CylinderGeometry(0.14, 0.22, 3.2, 10, 1, true);
  private floor = -1;

  constructor(scene: THREE.Object3D) {
    scene.add(this.root);
  }

  private add(k: RuneKey): void {
    const group = new THREE.Group();
    const stone = new THREE.Mesh(this.stoneGeo, this.stoneMat);
    stone.position.y = 0.23;
    const rune = new THREE.Mesh(this.runeGeo, this.runeMat);
    rune.position.y = 0.72;
    const column = new THREE.Mesh(this.columnGeo, this.columnMat);
    column.position.y = 1.6;
    group.add(stone, rune, column);
    group.position.set(k.x / U, 0, k.y / U);
    this.root.add(group);
    this.views.set(k.id, { group, rune, phase: k.id * 1.7 });
  }

  /** A new floor: the keys of r.runes (none = nothing drawn). */
  setFloor(r: DungeonRun): void {
    this.clear();
    const s = r.runes?.floor === r.floor ? r.runes : undefined;
    this.floor = r.floor;
    for (const k of s?.items ?? []) this.add(k);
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

  /** Every frame: keys no longer in the run leave; the runes bob and turn (still with reduced motion). */
  update(t: number, r: DungeonRun, still: boolean): void {
    if (r.floor !== this.floor) this.setFloor(r);
    const left = new Set((r.runes?.floor === r.floor ? r.runes.items : []).map((k) => k.id));
    for (const [id, v] of this.views) {
      if (!left.has(id)) {
        this.root.remove(v.group);
        this.views.delete(id);
        continue;
      }
      if (still) continue;
      v.rune.position.y = 0.72 + Math.sin(t * 2.4 + v.phase) * 0.06;
      v.rune.rotation.y = t * 1.3 + v.phase;
    }
    if (!still) this.columnMat.opacity = COLUMN_OPACITY + Math.sin(t * 1.9) * 0.04;
  }
}
