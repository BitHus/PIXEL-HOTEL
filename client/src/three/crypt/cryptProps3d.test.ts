import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { buildProp } from './cryptModels.ts';
import { CRYPT_PIECES, MADE, cryptPropsIn, madeProp, takeKit } from './cryptProps3d.ts';

const b = fs.readFileSync(path.resolve(import.meta.dirname, '../../assets/models/crypt-props.glb'));
const g = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
const tris = (id: string): number => g.accessors[g.meshes.find((m: { name: string }) => m.name === id).primitives[0].indices].count / 3;

describe('the made crypt props', () => {
  it('are one light file: one material, one pair of pictures', () => {
    expect(b.length).toBeLessThan(1900 * 1024);
    expect(g.materials).toHaveLength(1);
    expect(g.images).toHaveLength(2);
    expect(g.meshes.map((m: { name: string }) => m.name).sort()).toEqual([...CRYPT_PIECES].sort());
  });

  it('stand on the floor inside their own cell, few triangles each', () => {
    for (const id of CRYPT_PIECES) {
      const p = g.meshes.find((m: { name: string }) => m.name === id).primitives[0];
      const { min, max } = g.accessors[p.attributes.POSITION];
      expect(tris(id), id).toBeLessThanOrEqual(1350);
      expect(Math.abs(min[1]), id).toBeLessThan(0.03);
      for (const k of [0, 2]) expect(Math.max(-min[k], max[k]), id).toBeLessThanOrEqual(0.56);
      expect(max[1], id).toBeLessThanOrEqual(1.75);
    }
  });

  it('every piece is used somewhere', () => {
    expect(new Set(Object.values(MADE).flat())).toEqual(new Set(CRYPT_PIECES));
  });

  it('without the file the plain shapes stand there, flames and all', () => {
    expect(cryptPropsIn()).toBe(false);
    expect(madeProp(new THREE.Group(), 'brazier', 1)).toBeNull();
    const own = new THREE.Group();
    expect(buildProp(own, 'brazier', 1).length).toBeGreaterThan(0);
    expect(own.children.length).toBeGreaterThan(1);
  });

  it('refuses a file that misses a piece', () => {
    expect(() => takeKit(new THREE.Group())).toThrow(/not in crypt-props/);
  });
});
