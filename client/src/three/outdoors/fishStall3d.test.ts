import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { smokedPlaces } from '../beach/beachHouses3d.ts';
import { STALL_BODY, STALL_SELLER, smokedOf, STALL_TRIS, stallOf } from './fishStall3d.ts';

const FILE = readFileSync(new URL('../../assets/models/fish-stall.glb', import.meta.url));

/** The file without its picture (node cannot decode it). */
function shapes(): Promise<THREE.Object3D> {
  const n = FILE.readUInt32LE(12);
  const j = JSON.parse(FILE.subarray(20, 20 + n).toString()) as { materials: object[] } & Record<string, unknown>;
  for (const k of ['images', 'textures', 'samplers']) delete j[k];
  for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = ['KHR_mesh_quantization'];
  j.materials = j.materials.map(() => ({}));
  let s = JSON.stringify(j);
  while (s.length % 4) s += ' ';
  const rest = FILE.subarray(20 + n);
  const head = Buffer.from(FILE.subarray(0, 20));
  head.writeUInt32LE(20 + s.length + rest.length, 8);
  head.writeUInt32LE(s.length, 12);
  return new GLTFLoader().parseAsync(new Uint8Array(Buffer.concat([head, Buffer.from(s), rest])).buffer, '').then((g) => g.scene);
}

describe('the fishmonger\'s stall', () => {
  it('stays light: one draw call, a second one for its snow, under its triangles and 750 KB', async () => {
    const scene = await shapes();
    const [bare, white] = [stallOf(scene, false), stallOf(scene, true)];
    expect([bare.children.length, white.children.length]).toEqual([1, 2]);
    const tris = white.children.reduce((n, o) => n + (o as THREE.Mesh<THREE.BufferGeometry>).geometry.index!.count / 3, 0);
    expect(tris).toBeLessThanOrEqual(STALL_TRIS + 500);
    expect(FILE.length).toBeLessThan(750 * 1024);
  });

  it('hangs its smoked fish by the mouth at the places given, light, and never on the stall itself', async () => {
    const scene = await shapes();
    const places = smokedPlaces(35.5, 7.5);
    const m = smokedOf(scene, places);
    expect(m.count).toBe(places.length);
    expect(m.geometry.index!.count / 3).toBeLessThanOrEqual(240);
    m.computeBoundingBox();
    expect(m.boundingBox!.max.y).toBeCloseTo(1.22, 1);
    expect(m.boundingBox!.min.y).toBeGreaterThan(0.5);
    expect(m.boundingBox!.max.x - m.boundingBox!.min.x).toBeLessThan(3.4);
    expect(stallOf(scene, true).getObjectByName('smoked')).toBeUndefined();
  });

  it('stands on the ground inside what a tap may hit, and leaves the seller his place', async () => {
    const stall = stallOf(await shapes(), false);
    const b = new THREE.Box3().setFromObject(stall);
    expect(Math.abs(b.min.y)).toBeLessThan(0.02);
    expect(b.max.y).toBeGreaterThan(2.3);
    for (const v of [b.min.x - (STALL_BODY.x - STALL_BODY.hw), STALL_BODY.x + STALL_BODY.hw - b.max.x, b.min.z - (STALL_BODY.z - STALL_BODY.hd), STALL_BODY.z + STALL_BODY.hd - b.max.z]) expect(v).toBeGreaterThan(-0.08);
    // From over the seller's head down to the step nothing is in the way, seen from the front high up.
    const mesh = stall.children[0] as THREE.Mesh;
    const down = new THREE.Raycaster(new THREE.Vector3(STALL_SELLER.x, 1.9, STALL_SELLER.z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh);
    expect(down[0]!.point.y).toBeCloseTo(STALL_SELLER.step, 1);
    const eye = new THREE.Raycaster(new THREE.Vector3(STALL_SELLER.x, 1.3, STALL_SELLER.z), new THREE.Vector3(0, 1, 1).normalize()).intersectObject(mesh);
    expect(eye).toEqual([]);
  });
});
