// 3D body: the Blender glb (art-src/blender/build_body.py) loads, maps onto the rig's bones, keeps every region and fits
// the phone budget; every role bakes onto it under the triangle budget.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bodyFromGltf, setBody, type Region } from './body3d.ts';
import { figureOf } from './figure3d.ts';
import { ROLES, roleLook } from './roles3d.ts';
import { BONE_INDEX } from './rig3d.ts';
import { HAIR, HATS } from './parts3d.ts';

const glb = readFileSync(new URL('../../assets/models/body.glb', import.meta.url));

describe('3D connected body', () => {
  it('loads the glb, maps its joints onto the rig and keeps the budget', async () => {
    const buf = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
    const gltf = await new GLTFLoader().parseAsync(buf, '');
    const body = bodyFromGltf(gltf.scene);
    const n = body.geo.getAttribute('position').count;
    expect(n / 3).toBe(body.tris.length);
    expect(body.tris.length).toBeLessThan(2400);
    const si = body.geo.getAttribute('skinIndex');
    const sw = body.geo.getAttribute('skinWeight');
    const used = new Set<number>();
    for (let v = 0; v < n; v++) {
      let s = 0;
      for (let k = 0; k < 4; k++) {
        s += sw.getComponent(v, k);
        if (sw.getComponent(v, k) > 0) used.add(si.getComponent(v, k));
      }
      expect(Math.abs(s - 1)).toBeLessThan(0.01);
    }
    for (const b of ['hips', 'chest', 'head', 'armL', 'foreR', 'thighL', 'shinR'] as const) expect(used.has(BONE_INDEX[b])).toBe(true);
    const parts = new Set<Region>(body.tris.map((t) => t.part));
    expect([...parts].sort()).toEqual(['arm', 'foot', 'hand', 'head', 'leg', 'neck', 'pelvis', 'torso']);
    // Feet on the floor, head about 1.5 cells up.
    const ys = body.tris.map((t) => t.y);
    expect(Math.min(...ys)).toBeLessThan(0.05);
    expect(Math.max(...ys)).toBeGreaterThan(1.4);

    setBody(body);
    for (const id of Object.keys(ROLES)) {
      const g = figureOf(roleLook(id)).geo;
      expect(g.getAttribute('position').count / 3, id).toBeLessThan(4500);
    }
    // Every sculpted hair and every hat on the round head stays in the budget too.
    const base = roleLook('waiter');
    for (const hairStyle of Object.keys(HAIR)) {
      const g = figureOf({ ...base, hat: undefined, hairStyle }).geo;
      expect(g.getAttribute('position').count / 3, hairStyle).toBeLessThan(4500);
    }
    for (const hat of Object.keys(HATS)) {
      const g = figureOf({ ...base, hairStyle: 'curly', hat }).geo;
      expect(g.getAttribute('position').count / 3, hat).toBeLessThan(4500);
    }
  });
});
