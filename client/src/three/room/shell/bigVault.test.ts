// THE BIG VAULT (30 Dec): the baked file keeps its parts and its cost, and stands where the rule blocks.
import { readFileSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { createRoom, vaultBlockers } from '@pixel-hotel/shared';
import { buildWorld } from '../../world.ts';
import { fadeWantedParts } from '../../core/occlusion.ts';
import { buildBigVault, TALL } from './bigVault.ts';

const ctx: unknown = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'createImageData' ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => undefined), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

interface Gltf {
  meshes: { name: string; primitives: { indices: number; attributes: Record<string, number> }[] }[];
  nodes: { name: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  accessors: { count: number; min?: number[]; max?: number[] }[];
}
const file = (name: string): URL => new URL(`../../../assets/models/${name}`, import.meta.url);
const glb = readFileSync(file('cellar.glb'));
const gltf = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')) as Gltf;
const part = (name: string) => gltf.meshes[gltf.nodes.find((n) => n.name === name)!.mesh!]!.primitives[0]!;

it('the file holds every part, with a picture mapping, for under 3,000 triangles and 700 KB', () => {
  let tris = 0;
  for (const name of ['floor', 'north', 'west', 'east', 'south', 'stair', 'pillar0', 'pillar1', 'beam', 'worn', 'niche', 'pane', 'wornNiche']) {
    const p = part(name);
    expect(p.attributes.TEXCOORD_0, name).toBeDefined();
    tris += gltf.accessors[p.indices]!.count / 3;
  }
  expect(tris).toBeLessThan(3_000);
  expect(statSync(file('cellar.webp')).size + glb.length).toBeLessThan(700_000);
});

it('the stair and the pillars stand on the cells the rule blocks', () => {
  const room = { ...createRoom(5, 'cellar', 1, 1), planV: 4 as const };
  const boxes = vaultBlockers(room);
  expect(boxes).toHaveLength(3);
  ['stair', 'pillar0', 'pillar1'].forEach((name, i) => {
    const a = gltf.accessors[part(name).attributes.POSITION!]!;
    const b = boxes[i]!;
    const mid = [(a.min![0]! + a.max![0]!) / 2, (a.min![2]! + a.max![2]!) / 2];
    expect(mid[0]! * 32, name).toBeGreaterThan(b.x);
    expect(mid[0]! * 32, name).toBeLessThan(b.x + b.w);
    expect(mid[1]! * 32, name).toBeGreaterThan(b.y);
    expect(mid[1]! * 32, name).toBeLessThan(b.y + b.h);
  });
});

it('the new cellar draws its own vault: two lamps, no old walls', () => {
  const w = buildWorld({ ...createRoom(5, 'cellar', 1, 1), planV: 4 as const });
  let lights = 0;
  let tris = 0;
  w.group.traverseVisible((o) => {
    if ((o as THREE.PointLight).isPointLight) lights++;
    const m = o as THREE.Mesh;
    if (m.isMesh) tris += (m.geometry.index?.count ?? m.geometry.attributes.position!.count) / 3;
  });
  expect(lights).toBe(2);
  expect(tris).toBeLessThan(3_000);
  expect(w.seeThrough).toBeDefined();
  expect(createRoom(5, 'cellar', 1, 1).planV).toBeUndefined(); // an old cellar keeps its own shell
  const old = buildWorld(createRoom(5, 'cellar', 1, 1));
  expect(old.seeThrough).toBeUndefined();
  const g = new THREE.Group();
  buildBigVault(16, 12, true, { north: g, west: g, east: g, south: g }, g).seeThrough({ x: 5, z: 2 }, { x: 0, z: 1 });
});

it('a low wall takes along what lies behind it: the light from its window goes out, and comes back with the wall', () => {
  const wall = { north: new THREE.Group(), west: new THREE.Group(), east: new THREE.Group(), south: new THREE.Group() };
  const own = new THREE.Group();
  const v = buildBigVault(16, 12, true, wall, own);
  const shaft = (): boolean => own.children[0]!.children[1]!.visible;
  wall.east.scale.y = 0.2;
  v.seeThrough({ x: 5, z: 6 }, { x: 0, z: 1 });
  expect(shaft()).toBe(false);
  wall.east.scale.y = 1;
  v.seeThrough({ x: 5, z: 6 }, { x: 0, z: 1 });
  expect(shaft()).toBe(true);
});

it('the great beam goes see-through when it crosses the doll, seen from the back', () => {
  const g = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
  const hit = [5, 6, 7, 8].map((z) => fadeWantedParts(false, TALL.beam!, { x: 10, z }, g));
  expect(hit).toContain(true);
  expect(fadeWantedParts(false, TALL.beam!, { x: 10, z: 11.5 }, { x: Math.SQRT1_2, z: Math.SQRT1_2 })).toBe(false);
});

it('the great beam ends in the walls: the right one, and round the corner the back one, right of the door', () => {
  const a = gltf.accessors[part('beam').attributes.POSITION!]!;
  expect(a.min![2]!).toBeCloseTo(0, 1);
  expect(a.max![0]!).toBeCloseTo(16, 1);
  expect(a.min![0]!).toBeGreaterThan(2.7); // clear of the stair and the door
});
