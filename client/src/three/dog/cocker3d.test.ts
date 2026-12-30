// The cocker's file has the clips and bones the game turns, its paws stay on the floor and still under it, and the small turns never pile up.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { DogBody } from './dogBody3d.ts';
import { type CockerFile, type CockerPose, CockerRig, gaitOf } from './cocker3d.ts';

const SCALE = 1.5;
const calm: CockerPose = { sit: false, speed: 0, mode: 'none', glad: false, eager: false };

/** The file without its pictures (Node cannot decode them). */
async function read(): Promise<CockerFile> {
  const b = readFileSync(new URL('../../assets/models/pet-cocker.glb', import.meta.url));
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

function skin(rig: CockerRig): THREE.SkinnedMesh {
  let m: THREE.SkinnedMesh | null = null;
  rig.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) m = o; });
  return m!;
}
function box(rig: CockerRig): THREE.Box3 {
  rig.root.updateMatrixWorld(true);
  const m = skin(rig);
  const out = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < m.geometry.getAttribute('position').count; i++) out.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld));
  return out;
}
const run = (rig: CockerRig, p: Partial<CockerPose>, s: number, still = false): void => {
  for (let t = 0; t < s; t += 1 / 60) rig.pose({ ...calm, ...p }, 1 / 60, t, still);
};

describe('the cocker', () => {
  it('has ONE shadow (owner 30 Dec): its own from the sun; the faint disc only where nothing casts', async () => {
    const casts = (root: THREE.Object3D): number => {
      let n = 0;
      root.traverse((o) => { if (o instanceof THREE.Mesh && o.castShadow) n++; });
      return n;
    };
    expect(casts(new CockerRig(await read(), SCALE).root)).toBe(1);
    const pool = (sun: boolean): number => {
      const scene = new THREE.Scene();
      const light = new THREE.DirectionalLight('white', 2);
      light.castShadow = sun;
      const body = new DogBody();
      scene.add(light, body.group);
      body.draw({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, mode: 'stand' }, 0.016, 0, false);
      const discs = body.group.children.filter((o) => o.name === 'contactShadow') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
      expect(discs).toHaveLength(1);
      return discs[0]!.material.opacity;
    };
    expect(pool(true)).toBe(0);
    expect(pool(false)).toBeCloseTo(0.3);
  });
  it('stands, walks, runs, sits, sniffs and digs with its feet on the floor', async () => {
    const src = await read();
    const size: Record<string, [number, number]> = {};
    for (const [name, p] of Object.entries<Partial<CockerPose>>({ stand: {}, walk: { speed: 0.6 }, run: { speed: 3.5 }, sit: { sit: true }, sniff: { mode: 'sniff' }, dig: { mode: 'dig' }, glad: { glad: true } })) {
      const rig = new CockerRig(src, SCALE);
      run(rig, {}, 0.5);
      let [low, top] = [9, 0];
      run(rig, p, 2.5);
      for (let i = 0; i < 12; i++) {
        run(rig, p, 0.07);
        const b = box(rig);
        low = Math.min(low, b.min.y);
        top = Math.max(top, b.max.y);
      }
      size[name] = [low, top];
      rig.dispose();
    }
    console.info('cocker low / top', JSON.stringify(size));
    for (const [low, top] of Object.values(size)) {
      expect(low).toBeGreaterThan(-0.07);
      expect(low).toBeLessThan(0.06);
      expect(top).toBeLessThan(1.1);
    }
    expect(size.stand![1]).toBeGreaterThan(0.88);
    expect(size.sniff![1]).toBeLessThan(size.stand![1] - 0.08);
  });

  it('the steps keep up with the ground, without flicker between walking and running', () => {
    expect(gaitOf(0, 'run').gait).toBe('idle');
    expect(gaitOf(0.36, 'idle')).toEqual({ gait: 'walk', pace: 1 });
    expect(gaitOf(1.55, 'walk')).toEqual({ gait: 'run', pace: 1 });
    expect(gaitOf(0.65, 'walk').gait).toBe('walk');
    expect(gaitOf(0.65, 'run').gait).toBe('run');
    expect(gaitOf(4 / SCALE, 'run').pace).toBeLessThan(2); // your own walk, 4 units a second
  });

  it('a held pose stays the same (nothing piles up) and two dogs do not share bones', async () => {
    const src = await read();
    const [a, b] = [new CockerRig(src, SCALE), new CockerRig(src, SCALE)];
    run(a, { mode: 'sniff' }, 0.1, true);
    const first = box(a);
    run(a, { mode: 'sniff' }, 2, true);
    expect(box(a).max.distanceTo(first.max)).toBeLessThan(1e-4);
    run(b, {}, 0.1, true);
    expect(box(b).max.y).toBeGreaterThan(first.max.y);
    a.dispose();
    run(b, { sit: true }, 3);
    expect(skin(b).geometry).toBe(skin(new CockerRig(src, SCALE)).geometry);
  });
});
