// D16 BLOCK SHAPES (fence, slab, window pane) in 3D: the boxes stay inside their cell, a shape draws like a cube (6 material groups), the
// layer gives each look + shape ONE instanced mesh and turns a fence / pane by its axis. I2: glowing blocks dim by day.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

// The look textures are drawn on a canvas (no document in Node): plain textures stand in.
vi.mock('./blockTextures.ts', async (orig) => ({
  ...(await orig<typeof import('./blockTextures.ts')>()),
  lookFaces: () => ({ side: new THREE.Texture(), top: new THREE.Texture() }),
  crackTexture: () => new THREE.Texture(),
}));
import { createRoom, type BlockCell, type BlockId } from '@pixel-hotel/shared';
import { BlockLayer3d } from './blocks3d.ts';
import { BLOCK_H, BLOCK_W, blockInstances } from './blockLayout.ts';
import { mergeBoxes, shapeBoxes, shapeGeometry, type ShapeKind } from './shapeGeo.ts';
import { DUSK_GLOW_DAY } from '../fx/duskGlow.ts';

const KINDS: ShapeKind[] = ['fence', 'slab', 'pane', 'trellis'];
const cell = (id: BlockId, facing?: number): BlockCell[] => [{ id, hits: 0, hitAt: 0, ...(facing === undefined ? {} : { facing }) }];
const roomOf = (blocks: Record<string, BlockCell[]>) => ({ ...createRoom(1, 'farm', 1, 1), blocks }) as never;

describe('D16 shape geometry', () => {
  it('every box of every shape lies inside the block frame', () => {
    for (const k of KINDS) {
      for (const b of shapeBoxes(k)) {
        expect(Math.abs(b.cx) + b.sx / 2, k).toBeLessThanOrEqual(BLOCK_W / 2 + 1e-9);
        expect(Math.abs(b.cz) + b.sz / 2, k).toBeLessThanOrEqual(BLOCK_W / 2 + 1e-9);
        expect(b.cy - b.sy / 2, k).toBeGreaterThanOrEqual(-BLOCK_H / 2 - 1e-9);
        expect(b.cy + b.sy / 2, k).toBeLessThanOrEqual(BLOCK_H / 2 + 1e-9);
      }
    }
  });
  it('a slab is half a block high from the bottom; a pane is thin and full height; a fence runs along x (facing 0)', () => {
    const [slab] = shapeBoxes('slab');
    expect(slab!.cy - slab!.sy / 2).toBeCloseTo(-BLOCK_H / 2);
    expect(slab!.sy).toBeCloseTo(BLOCK_H / 2);
    const [pane] = shapeBoxes('pane');
    expect(pane!.sz).toBeLessThan(0.2);
    expect(pane!.sy).toBeCloseTo(BLOCK_H);
    const rails = shapeBoxes('fence').filter((b) => b.sx > 0.5);
    expect(rails).toHaveLength(2);
    for (const r of rails) expect(r.sx).toBeCloseTo(BLOCK_W);
  });
  it('merged into at most 6 material groups (a shape costs the draw calls of a cube), cached per shape', () => {
    for (const k of KINDS) {
      const g = shapeGeometry(k);
      expect(g.groups.length, k).toBeLessThanOrEqual(6);
      expect(new Set(g.groups.map((x) => x.materialIndex)).size, k).toBe(g.groups.length);
      expect(shapeGeometry(k)).toBe(g);
      expect(g.getIndex()!.count).toBe(shapeBoxes(k).length * 36);
    }
    expect(mergeBoxes(shapeBoxes('fence')).groups.map((x) => x.materialIndex)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe('D16 shapes in the block layer', () => {
  it('draws the trellis canopy on the same axis as a fence', () => {
    const list = blockInstances(roomOf({ '1,1': cell('grape_trellis', 3) }), 0);
    expect(list[0]).toMatchObject({ shape: 'trellis', facing: 1 });
    expect(shapeBoxes('trellis').some(b => b.sx === BLOCK_W && b.sy > BLOCK_H / 2)).toBe(true);
  });
  it.each(['grape_trellis', 'plank_fence', 'window_pane', 'oak_stairs'] as const)('updates %s in place when only facing changes', id => {
    const layer = new BlockLayer3d(new THREE.Group());
    layer.set(roomOf({ '1,1': cell(id, 0) }), 0);
    const mesh = layer.group.children.find(o => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 0) as THREE.InstancedMesh;
    const before = new THREE.Matrix4(), after = new THREE.Matrix4();
    mesh.getMatrixAt(0, before);
    layer.set(roomOf({ '1,1': cell(id, 1) }), 1);
    mesh.getMatrixAt(0, after);
    expect(after.equals(before)).toBe(false);
  });
  it('instances carry the shape; fence and pane keep their axis, a slab none', () => {
    const room = roomOf({ '1,1': cell('plank_fence', 3), '2,1': cell('stone_slab'), '3,1': cell('window_pane', 0) });
    const list = blockInstances(room, 0);
    expect(list.map((b) => [b.shape, b.facing])).toEqual([['fence', 1], ['slab', undefined], ['pane', 0]]);
  });
  it('one instanced mesh per look + shape: two fences and a slab = 2 meshes, 12 calls; a fence turned north-south is rotated', () => {
    const room = roomOf({ '1,1': cell('plank_fence', 0), '2,1': cell('plank_fence', 1), '3,1': cell('stone_slab') });
    const layer = new BlockLayer3d(new THREE.Group());
    layer.set(room, 0);
    expect(layer.stats()).toEqual({ calls: 12, blocks: 3 });
    const meshes = layer.group.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 0) as THREE.InstancedMesh[];
    const fence = meshes.find((m) => String(m.userData.blockKey).endsWith('|fence'))!;
    expect(fence.count).toBe(2);
    const yaw = (i: number): number => {
      const m = new THREE.Matrix4();
      fence.getMatrixAt(i, m);
      return new THREE.Euler().setFromRotationMatrix(m).y;
    };
    expect(yaw(0)).toBeCloseTo(0);
    expect(Math.abs(yaw(1))).toBeCloseTo(Math.PI / 2);
  });
});

describe('I2 glowing blocks switch on at dusk', () => {
  it('by day a lantern block glows at the day share, its light too; at night in full', () => {
    const room = roomOf({ '1,1': cell('lantern_block') });
    const layer = new BlockLayer3d(new THREE.Group());
    let hour: number | null = 12;
    layer.hourOf = () => hour;
    layer.set(room, 0);
    layer.update(0.016, 10);
    expect(layer.duskShare()).toBeCloseTo(DUSK_GLOW_DAY);
    const mesh = layer.group.children.find((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 0) as THREE.InstancedMesh;
    const mat = (mesh.material as THREE.MeshStandardMaterial[])[0]!;
    const full = mat.userData.glow as number;
    expect(full).toBeGreaterThan(0);
    expect(mat.emissiveIntensity).toBeCloseTo(full * DUSK_GLOW_DAY);
    const light = layer.group.children.find((o) => (o as THREE.PointLight).isPointLight && (o as THREE.PointLight).intensity > 0) as THREE.PointLight;
    expect(light.intensity).toBeCloseTo(2.2 * DUSK_GLOW_DAY);
    hour = 23;
    layer.update(0.016, 500); // read at most once a second
    expect(layer.duskShare()).toBeCloseTo(DUSK_GLOW_DAY);
    layer.update(0.016, 1100);
    expect(layer.duskShare()).toBe(1);
    expect(mat.emissiveIntensity).toBeCloseTo(full);
    expect(light.intensity).toBeCloseTo(2.2);
    hour = null; // no clock: full, as before
    layer.update(0.016, 2200);
    expect(layer.duskShare()).toBe(1);
  });
});
