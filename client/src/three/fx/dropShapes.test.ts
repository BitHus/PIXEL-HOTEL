import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DROP_BLOCK_W, miniGeo, dropModel, DROP_CROP_LONG, DROP_CROP_SIZE, DROP_PIP_H, dropChunk, dropShapeOf, isPipSeed } from './dropShapes.ts';
import { itemColor } from '../core/itemColor.ts';
import { BLOCK_TYPES, DRINK_TYPES, FOOD_TYPES } from '@pixel-hotel/shared';
import { LOOT_MODEL_IDS, lootModel } from './lootShapes.ts';
import { CROP_MODEL_IDS } from '../blocks/cropModels3d.ts';

describe('drop shapes (what a ground drop looks like)', () => {
  it('picks a shape by what the item is', () => {
    expect(dropShapeOf('dirt')).toBe('block');
    expect(dropShapeOf('turnip_seed')).toBe('seed');
    expect(dropShapeOf('turnip')).toBe('crop');
    expect(dropShapeOf('wood')).toBe('log');
    expect(dropShapeOf('copper_ore')).toBe('ore');
    expect(dropShapeOf('gold')).toBe('coin');
    expect(dropShapeOf('gem')).toBe('gem');
    expect(dropShapeOf('no_such_item')).toBe('pebble');
  });
  it('28 DEC: the rough jewel of the mine drops in its own colour, not as a sky-blue gem of money', () => {
    const c = (dropModel('gem', 'ultra_rare').getObjectByName('chunk')!.children[0] as THREE.Mesh).geometry.getAttribute('color');
    // the stone comes first in the mesh: red well over green, and over blue
    let [r, g, b] = [0, 0, 0];
    for (let i = 0; i < 60; i++) { r += c.getX(i); g += c.getY(i); b += c.getZ(i); }
    expect(r).toBeGreaterThan(g * 2);
    expect(r).toBeGreaterThan(b);
  });
  it('2 JAN: the rough jewel, wood, cloth and bone are their own models: one shared mesh, light, on the ground, every face outwards', () => {
    expect(LOOT_MODEL_IDS).toEqual(expect.arrayContaining(['bone', 'cloth', 'crypt_shard', 'crystal', 'gem', 'royal_bone', 'wood', 'coal', 'diamond', 'slime_gel', 'bat_wing', 'rusty_buckle', 'golden_acorn', 'red_dye', 'carnival_token']));
    const geos = new Set<THREE.BufferGeometry>();
    for (const id of LOOT_MODEL_IDS) {
      const m = lootModel(id)!;
      geos.add(m.geometry);
      expect(lootModel(id)!.geometry, id).toBe(m.geometry);
      const pos = m.geometry.getAttribute('position');
      const nor = m.geometry.getAttribute('normal');
      expect(pos.count / 3, id).toBeLessThanOrEqual(800);
      const b = m.geometry.boundingBox!;
      expect(b.min.y, id).toBeGreaterThanOrEqual(-0.002);
      expect(b.min.y, id).toBeLessThan(0.02);
      expect(Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), id).toBeGreaterThan(0.28);
      const [p, q, r, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      let volume = 0;
      for (let i = 0; i < pos.count; i += 3) {
        p.fromBufferAttribute(pos, i); q.fromBufferAttribute(pos, i + 1); r.fromBufferAttribute(pos, i + 2); n.fromBufferAttribute(nor, i);
        volume += p.dot(q.clone().cross(r)) / 6;
        expect(Number.isFinite(n.length()), id).toBe(true);
        expect(q.clone().sub(p).cross(r.clone().sub(p)).dot(n), `${id} ${i}`).toBeGreaterThanOrEqual(-1e-7);
      }
      expect(volume, id).toBeGreaterThan(0.0005);
    }
    expect(geos.size).toBe(LOOT_MODEL_IDS.length);
    for (const id of ['pet_fox', 'no_such_item']) expect(lootModel(id), id).toBeNull();
  });
  it('uses the dedicated treasure and kitchen meshes for actual drops', () => {
    for (const id of [
      'throne_piece', 'gilded_lock', 'greedy_heart', 'king_seal', 'crown_shard', 'kings_heart',
      'midwinter_stamp_2026', 'old_one_scale', 'sunward_setting', 'moonward_setting', 'dowsing_lantern',
      'flour', 'sugar', 'dough', 'raw_kroket',
    ]) {
      const mesh = dropModel(id, 'common').getObjectByName('chunk')!.children[0] as THREE.Mesh;
      expect(mesh.geometry, id).toBe(lootModel(id)!.geometry);
    }
  });
  it('every model is a group named chunk with at most 4 small meshes, above the ground', () => {
    for (const id of ['dirt', 'planks', 'turnip_seed', 'turnip', 'wood', 'copper_ore', 'gold', 'gem', 'cloth', 'bone', 'royal_bone', 'crystal', 'crypt_shard', 'stripe_pike', 'pebble_perch', 'no_such_item']) {
      const g = dropChunk(id, '#c0a060');
      expect(g.name, id).toBe('chunk');
      let n = 0;
      g.traverse((o) => { if (o instanceof THREE.Mesh) n++; });
      expect(n, id).toBeGreaterThan(0);
      expect(n, id).toBeLessThanOrEqual(4);
      const b = new THREE.Box3().setFromObject(g);
      expect(b.min.y, id).toBeGreaterThanOrEqual(-0.01);
      expect(b.max.y, id).toBeLessThan(0.45);
      expect(b.max.x - b.min.x, id).toBeLessThan(0.5);
    }
    for (const id of LOOT_MODEL_IDS) {
      const b = new THREE.Box3().setFromObject(dropChunk(id, '#c0a060'));
      expect(b.max.y, id).toBeLessThan(0.45);
      expect(Math.max(b.max.x - b.min.x, b.max.z - b.min.z), id).toBeLessThan(0.5);
    }
  });
  it('2 JAN: a plain block falls as a whole cube, a shaped one in its own shape, in two parts', () => {
    const tris = (id: string): number => miniGeo(id).reduce((n, g) => n + g.getIndex()!.count / 3, 0);
    for (const id of ['dirt', 'stone', 'brick', 'glass', 'obsidian', 'quartz']) {
      expect(tris(id), id).toBe(12);
      const b = new THREE.Box3();
      for (const g of miniGeo(id)) b.union(new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute));
      for (const size of b.getSize(new THREE.Vector3()).toArray()) expect(size, id).toBeCloseTo(DROP_BLOCK_W, 3);
      expect(miniGeo(id)[1].getIndex()!.count / 3, id).toBe(2); // the top face
    }
    for (const shape of ['stairs', 'fence', 'slab', 'pane'] as const) {
      const t = BLOCK_TYPES.find((b) => b.shape === shape);
      if (t) expect(miniGeo(t.id)[0], shape).not.toBe(miniGeo('dirt')[0]);
    }
    expect(miniGeo('hearthstar')[0]).not.toBe(miniGeo('dirt')[0]); // the legendary frame
  });
  it('2 JAN: a drink or a dish falls as the one you serve, without its shadow helper', () => {
    for (const { id } of [DRINK_TYPES[0]!, FOOD_TYPES[0]!]) {
      const meshes: THREE.Mesh[] = [];
      dropChunk(id, '#c0a060').traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
      expect(meshes.length, id).toBeGreaterThan(0);
      expect(meshes.some((m) => m.userData.shadowProxy), id).toBe(false);
      const again: THREE.Mesh[] = [];
      dropChunk(id, '#c0a060').traverse((o) => { if (o instanceof THREE.Mesh) again.push(o); });
      expect(again[0]!.geometry, id).toBe(meshes[0]!.geometry);
    }
  });
  it('B6: a fallen block seed is its pip in the seed look (shared geometry, one material per look); a food seed keeps the plain seed', () => {
    const first = (id: string): THREE.Mesh => {
      let m: THREE.Mesh | null = null;
      dropChunk(id, '#c0a060').traverse((o) => { if (!m && o instanceof THREE.Mesh) m = o; });
      return m!;
    };
    expect(isPipSeed('dirt_seed')).toBe(true);
    expect(isPipSeed('stone_bricks_seed')).toBe(true);
    expect(isPipSeed('turnip_seed')).toBe(false);
    const [dirt, brick] = [first('dirt_seed'), first('brick_seed')];
    expect(dirt.geometry).toBe(brick.geometry);
    expect(dirt.material).not.toBe(brick.material);
    expect(first('dirt_seed').material).toBe(dirt.material);
    expect((dirt.material as THREE.MeshStandardMaterial).map).toBeTruthy();
    expect(first('turnip_seed').geometry).not.toBe(dirt.geometry);
    const b = new THREE.Box3().setFromObject(dropChunk('brick_seed', '#c0a060'));
    expect(b.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(b.max.y).toBeLessThan(0.45);
    expect(b.max.y).toBeGreaterThan(DROP_PIP_H);
  });
  it('FV3: a crop drops as its harvested model in small, one cached mesh per crop', () => {
    for (const id of CROP_MODEL_IDS) {
      expect(dropShapeOf(id), id).toBe('crop');
      const a = dropChunk(id, '#c0a060');
      const meshes: THREE.Mesh[] = [];
      a.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
      expect(meshes.length, id).toBe(1);
      const b = new THREE.Box3().setFromObject(a);
      const dims = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].sort((p, q) => p - q);
      expect(dims[1]!, id).toBeLessThanOrEqual(DROP_CROP_SIZE + 1e-6);
      expect(dims[2]!, id).toBeLessThanOrEqual(DROP_CROP_LONG + 1e-6);
      expect(Math.max(dims[1]! / DROP_CROP_SIZE, dims[2]! / DROP_CROP_LONG), id).toBeCloseTo(1, 3);
      expect(b.min.y, id).toBeGreaterThanOrEqual(0);
      let again: THREE.Mesh | null = null;
      dropChunk(id, '#c0a060').traverse((o) => { if (o instanceof THREE.Mesh) again = o; });
      expect(again!.geometry, id).toBe(meshes[0]!.geometry);
      expect(again!.material, id).toBe(meshes[0]!.material);
    }
  });
});
