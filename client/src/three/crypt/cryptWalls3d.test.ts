import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { takePieces } from './cryptProps3d.ts';
import { WALL_PIECES, bannerFor, cryptWallsIn, wallPiece } from './cryptWalls3d.ts';
import { CryptBays3d } from './cryptBays3d.ts';
import { fadeUniforms } from './cryptGround3d.ts';

const b = fs.readFileSync(path.resolve(import.meta.dirname, '../../assets/models/crypt-walls.glb'));
const g = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
const prim = (id: string) => g.meshes.find((m: { name: string }) => m.name === id).primitives[0];

describe('the made crypt wall pieces', () => {
  it('are one light file: one material, one pair of pictures', () => {
    expect(b.length).toBeLessThan(1700 * 1024);
    expect(g.materials).toHaveLength(1);
    expect(g.images).toHaveLength(2);
    expect(g.meshes.map((m: { name: string }) => m.name).sort()).toEqual([...WALL_PIECES].sort());
  });

  it('stay flat against the wall, inside their own cell, few triangles each', () => {
    for (const id of WALL_PIECES) {
      const { min, max } = g.accessors[prim(id).attributes.POSITION];
      expect(g.accessors[prim(id).indices].count / 3, id).toBeLessThanOrEqual(id === 'books' ? 1650 : 1350);
      expect(min[2], id).toBeGreaterThan(-0.02); // nothing inside the wall
      expect(max[2], id).toBeLessThanOrEqual(0.245);
      expect(Math.max(-min[0], max[0]), id).toBeLessThanOrEqual(0.51);
      expect(max[1], id).toBeLessThanOrEqual(1.62);
    }
  });

  it('have a place for every flame', () => {
    const names: string[] = g.nodes.map((n: { name: string }) => n.name);
    for (const [id, n] of [['wick_candles', 3], ['wick_burial', 1], ['wick_sconce', 2], ['fire_torch', 1]] as const) expect(names.filter((x) => x.startsWith(id)), id).toHaveLength(n);
  });

  it('a banner has the colour of its floor: red, blue, or the pale one dyed', () => {
    expect(['crimson', 'navy', 'plum'].map(bannerFor)).toEqual(['bannerred', 'bannerblue', 'banner']);
  });

  it('without the file the plain shapes stand there', () => {
    expect(cryptWallsIn()).toBe(false);
    expect(wallPiece('skulls')).toBeNull();
    const own = new THREE.Group();
    const bays = new CryptBays3d(own, fadeUniforms());
    bays.setFloor([{ c: 1, r: 1, side: 1, kind: 'ossuary', piece: 'skulls' }]);
    bays.layout(new Set(Array.from({ length: 16 }, (_, i) => i)), 4, () => 1, () => true, () => 1, [1, 1, 1]);
    expect(own.children.filter((o) => o.visible && (o as THREE.InstancedMesh).count === 1).map((o) => o.name)).toEqual(['crypt-bay-trim', 'crypt-bay-skulls']);
    bays.dispose();
    expect(own.children).toHaveLength(0);
  });

  it('refuses a file that misses a piece', () => {
    expect(() => takePieces(new THREE.Group(), WALL_PIECES, 'crypt-walls.glb')).toThrow(/not in crypt-walls/);
  });
});
