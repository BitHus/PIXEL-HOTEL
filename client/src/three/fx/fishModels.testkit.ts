// Tests only: the fish files read straight from disk (node has no pictures, so without them).
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { FISH_MODEL_IDS, putFish } from './fishModels3d.ts';

export const FISH_DIR = path.resolve(import.meta.dirname, '../../assets/models/fish');

interface Gltf {
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[];
  bufferViews: { byteOffset?: number }[];
}
export function readFish(id: string): THREE.BufferGeometry {
  const b = fs.readFileSync(path.join(FISH_DIR, `${id}.glb`));
  const jsonLong = b.readUInt32LE(12);
  const g = JSON.parse(b.toString('utf8', 20, 20 + jsonLong)) as Gltf;
  const bin = 20 + jsonLong + 8;
  const p = g.meshes[0]!.primitives[0]!;
  const read = (i: number): number[] => {
    const a = g.accessors[i]!;
    const at = bin + (g.bufferViews[a.bufferView]!.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const n = a.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3 } as Record<string, number>)[a.type]!;
    return Array.from({ length: n }, (_, k) => (a.componentType === 5126 ? b.readFloatLE(at + k * 4) : a.componentType === 5125 ? b.readUInt32LE(at + k * 4) : b.readUInt16LE(at + k * 2)));
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(read(p.attributes.POSITION!), 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(read(p.attributes.NORMAL!), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(read(p.attributes.TEXCOORD_0!), 2));
  geo.setIndex(read(p.indices));
  return geo;
}
export const putAllFish = (): void => FISH_MODEL_IDS.forEach((id) => putFish(id, readFish(id), null));
