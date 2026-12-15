// DB-3 world part: the toy blocks are real small models (from their bag charms), inside the triangle budget, filling the toy box, and
// the door swing / flame flicker stay in their cell.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createRoom } from '@pixel-hotel/shared';
import { BlockLayer3d } from './blocks3d.ts';
import { BLOCK_W, toyBox } from './blockLayout.ts';
import { doorSwing, flameFlicker, toyModel, toyTriangles, TOY_TRI_BUDGET, type ToyKind } from './toyModels3d.ts';

const KINDS: ToyKind[] = ['door', 'ball', 'campfire'];

describe('toy block models (DB-3 world part)', () => {
  it(`every toy stays within ${TOY_TRI_BUDGET} triangles and is normalised to the unit block box`, () => {
    for (const k of KINDS) {
      const m = toyModel(k);
      const tris = toyTriangles(k);
      console.log(`toy ${k}: ${tris} triangles, aspect ${m.aspect.x.toFixed(2)} x ${m.aspect.y.toFixed(2)} x ${m.aspect.z.toFixed(2)}`);
      expect(tris, k).toBeLessThanOrEqual(TOY_TRI_BUDGET);
      expect(tris, k).toBeGreaterThan(60); // a model, not a box (12 triangles)
      m.body.computeBoundingBox();
      const b = m.body.boundingBox!;
      for (const v of [b.min.x, b.min.y, b.min.z]) expect(v).toBeGreaterThanOrEqual(-BLOCK_W / 2 - 1e-6);
      for (const v of [b.max.x, b.max.y, b.max.z]) expect(v).toBeLessThanOrEqual(BLOCK_W / 2 + 1e-6);
      expect(m.body.attributes.color, k).toBeDefined();
      expect(m.flame !== null, k).toBe(k === 'campfire');
    }
  });

  it('the toy box keeps the model proportions (no squash: within 20% per axis pair)', () => {
    for (const k of KINDS) {
      const a = toyModel(k).aspect;
      const t = toyBox({ toy: k });
      expect(t.sx / t.sy / (a.x / a.y), `${k} x:y`).toBeGreaterThan(0.8);
      expect(t.sx / t.sy / (a.x / a.y), `${k} x:y`).toBeLessThan(1.25);
      expect(t.sz / t.sy / (a.z / a.y), `${k} z:y`).toBeGreaterThan(0.8);
      expect(t.sz / t.sy / (a.z / a.y), `${k} z:y`).toBeLessThan(1.25);
    }
  });

  it('the door swings about one hinge point from the middle (shut) to against the west side (open): inside its cell at rest, a small overhang mid-swing', () => {
    const open = toyBox({ toy: 'door', open: true });
    const shut = toyBox({ toy: 'door' });
    expect(doorSwing(0, open.ox)).toEqual({ yaw: 0, x: 0, z: 0 });
    const end = doorSwing(1, open.ox);
    expect(end.yaw).toBeCloseTo(Math.PI / 2);
    expect(end.x).toBeCloseTo(open.ox);
    expect(end.z).toBeCloseTo(0);
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const s = doorSwing(u, open.ox);
      // the four corners of the door's footprint (shut size) turned by yaw stay in the cell (half a block each way)
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const lx = (cx * shut.sx) / 2;
        const lz = (cz * shut.sz) / 2;
        const x = s.x + lx * Math.cos(s.yaw) + lz * Math.sin(s.yaw);
        const z = s.z - lx * Math.sin(s.yaw) + lz * Math.cos(s.yaw);
        expect(Math.abs(x), `u ${u}`).toBeLessThanOrEqual(u === 0 || u > 0.99 ? 0.5 + 1e-6 : 0.7);
        expect(Math.abs(z), `u ${u}`).toBeLessThanOrEqual(u === 0 || u > 0.99 ? 0.5 + 1e-6 : 0.7);
      }
    }
  });

  it('the flame flicker stays small (no jumping fire)', () => {
    for (let t = 0; t < 5; t += 0.05) {
      const f = flameFlicker(t, 1.3);
      for (const v of [f.sx, f.sy, f.sz]) {
        expect(v).toBeGreaterThan(0.8);
        expect(v).toBeLessThan(1.2);
      }
    }
  });
});

describe('toy blocks in the block layer (DB-3)', () => {
  it('draws every toy kind as ONE instanced model mesh (one call each), a flame mesh for fires, and swings a door that opens', () => {
    const blk = (id: string, open?: true) => [{ id, hits: 0, hitAt: 0, ...(open ? { open } : {}) }];
    const room = { ...createRoom(1, 'farm', 1, 1), blocks: { '1,1': blk('toy_door'), '2,1': blk('kick_ball'), '3,1': blk('campfire_block'), '4,1': blk('campfire_block') } } as never;
    const layer = new BlockLayer3d(new THREE.Group());
    layer.set(room, 0);
    expect(layer.stats()).toEqual({ calls: 4, blocks: 4 });
    const meshes = layer.group.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 0) as THREE.InstancedMesh[];
    const door = meshes.find((m) => m.userData.blockKey === 'toy:door')!;
    const at = (): THREE.Vector3 => {
      const m = new THREE.Matrix4();
      door.getMatrixAt(0, m);
      return new THREE.Vector3().setFromMatrixPosition(m);
    };
    expect(at().x).toBeCloseTo(1.5);
    const opened = { ...(room as { blocks: Record<string, unknown> }), blocks: { ...(room as { blocks: Record<string, unknown> }).blocks, '1,1': blk('toy_door', true) } } as never;
    layer.set(opened, 1);
    layer.update(0.1, 2);
    const mid = at().x;
    expect(mid).toBeLessThan(1.5);
    layer.update(1, 3);
    expect(at().x).toBeCloseTo(1.5 + toyBox({ toy: 'door', open: true }).ox * BLOCK_W);
    expect(mid).toBeGreaterThan(at().x);
  });
});
