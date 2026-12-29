// For the tests: an animal's file without its picture (node cannot decode it).
import { readFileSync } from 'node:fs';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { BeastFile, BeastKind } from './beastRig.ts';

export const beastBytes = (kind: BeastKind): Buffer => readFileSync(new URL(`../../assets/models/${kind}.glb`, import.meta.url));

export const readBeast = (kind: BeastKind): Promise<BeastFile> => readPlainGlb(beastBytes(kind));

/** Any model file, its pictures left out. */
export function readPlainGlb(b: Buffer): Promise<GLTF> {
  const len = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + len).toString()) as Record<string, unknown>;
  for (const k of ['images', 'textures', 'extensionsUsed', 'extensionsRequired']) delete j[k];
  j.materials = [{}];
  let s = JSON.stringify(j);
  while (s.length % 4) s += ' ';
  const head = Buffer.from(b.subarray(0, 20));
  const rest = b.subarray(20 + len);
  head.writeUInt32LE(20 + s.length + rest.length, 8);
  head.writeUInt32LE(s.length, 12);
  return new GLTFLoader().parseAsync(new Uint8Array(Buffer.concat([head, Buffer.from(s), rest])).buffer, '');
}
