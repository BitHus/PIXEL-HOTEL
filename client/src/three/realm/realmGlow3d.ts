// D27 GLOWING BLOCKS ON THE LAND AT DUSK (open visuals 18 Dec). In rooms a glowing block (glowshroom, star lantern, lava glass, the
// MORE BLOCKS lights ...) has an emissive material dimmed by day (blocks/blocks3d.ts setDusk + fx/duskGlow.ts). On the land every block
// is a vertex-coloured cube in the chunk mesh with no emission, so the same blocks sat there matte at night. This layer gives each one a
// soft additive SHELL in its glow colour (one instanced draw call for the whole land, none while there are none), at the land's dusk
// share: a faint ember by day, full from dusk to dawn. The lantern block is a toy with its own lit panes and lights (realmToys3d.ts).
// B7 (23 Dec): the faces are drawn now and shine by themselves (realmGems.ts packGemAlpha), and a shell OVER them washed the drawing out to
// plain white: only the shell's inside is drawn, so it is a rim of light round the block's outline.
// Look only: no rule; the land's scan follows the toys' (whole grid on set, only the changed chunks after a hit or place).
import * as THREE from 'three';
import { getCell, isBlockId, PALETTE, PALETTE_NAMES, type RealmGrid, realmBlockId, toyUseOf } from '@pixel-hotel/shared';
import { blockLook } from '../blocks/blockLooks.ts';
import { type ChunkRef, type ColumnArea, chunkAreas, chunkSet, gridArea, inChunkSet } from './chunkScan.ts';
import { placedFindModel } from './wildFindsPlan.ts';

/** The most glowing blocks drawn with a shell (the rest stay plain; the land's block cap keeps this far off). */
export const GLOW_SHELL_CAP = 400;
/** The shell's size against the block (just outside its faces: no z-fighting with the chunk mesh). */
export const GLOW_SHELL_SIZE = 1.06;
/** The shell's strength at full night (additive opacity); by day it is this times the dusk share (DUSK_GLOW_DAY 0.25). */
export const GLOW_SHELL_NIGHT = 0.1;

/** The glow colour (palette name) of a block id on the land, or null when it does not glow (or is a toy with its own look). Pure. */
export function landGlowColor(id: string | null): string | null {
  if (!id || !isBlockId(id) || toyUseOf(id) !== null || placedFindModel(id)) return null; // BIG-LAND-4: a placed find glows in its own model
  const look = blockLook(id);
  if (!(look.glow > 0)) return null;
  return look.glowOnly[0] ?? look.top;
}

/** The shell opacity at a dusk share (0..1). Pure. */
export function glowShellOpacity(share: number): number {
  return GLOW_SHELL_NIGHT * Math.max(0, Math.min(1, share));
}

interface GlowCell {
  x: number;
  y: number;
  z: number;
  color: string;
}

export class RealmGlow3d {
  readonly mesh: THREE.InstancedMesh;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly cells = new Map<string, GlowCell>();
  /** Glow colour per palette index of the grid now (undefined = not read yet). */
  private colorOf = new Map<readonly string[], (string | null)[]>();
  private dirty = false;

  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: GLOW_SHELL_NIGHT, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.BackSide });
    const s = GLOW_SHELL_SIZE;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(s, s, s), this.mat, GLOW_SHELL_CAP);
    this.mesh.name = 'realmGlow';
    this.mesh.count = 0;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false; // instances spread over the land; the one draw call is cheap
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  /** The glowing cells drawn now (e2e). */
  list(): GlowCell[] {
    return [...this.cells.values()];
  }

  /** The dusk share now (1 = night); sets the shell strength. */
  setDusk(share: number): void {
    this.mat.opacity = glowShellOpacity(share);
  }

  /** Rescans the whole land. */
  set(g: RealmGrid): void {
    this.cells.clear();
    this.scan(g, [gridArea(g)], null);
  }

  /** After a hit, place or plant: rescans only the changed chunks. */
  setChunks(g: RealmGrid, changed: readonly ChunkRef[]): void {
    this.scan(g, chunkAreas(g, changed), chunkSet(changed));
  }

  private paletteColors(g: RealmGrid): (string | null)[] {
    let list = this.colorOf.get(g.palette);
    if (!list) {
      list = [];
      this.colorOf = new Map([[g.palette, list]]);
    }
    for (let i = list.length; i < g.palette.length; i++) list.push(landGlowColor(realmBlockId(g.palette[i] ?? 'air')));
    return list;
  }

  private scan(g: RealmGrid, areas: readonly ColumnArea[], within: ReadonlySet<string> | null): void {
    const colors = this.paletteColors(g);
    if (within) for (const [k, c] of this.cells) if (inChunkSet(within, c.x, c.z)) this.cells.delete(k);
    if (colors.some((c) => c !== null)) {
      for (const a of areas)
        for (let z = a.z0; z < a.z1; z++)
          for (let x = a.x0; x < a.x1; x++)
            for (let y = 1; y < g.h; y++) {
              const color = colors[getCell(g, x, y, z)];
              if (color) this.cells.set(`${x},${y},${z}`, { x, y, z, color });
            }
    }
    this.dirty = true;
    this.flush();
  }

  private flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    let n = 0;
    for (const cell of this.cells.values()) {
      if (n >= GLOW_SHELL_CAP) break;
      m.makeTranslation(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
      this.mesh.setMatrixAt(n, m);
      const i = PALETTE_NAMES.indexOf(cell.color as (typeof PALETTE_NAMES)[number]);
      c.set(i >= 0 ? PALETTE[i]! : '#ffd27a');
      this.mesh.setColorAt(n, c);
      n++;
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
