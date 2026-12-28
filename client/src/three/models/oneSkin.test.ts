import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { oneSkin } from './oneSkin.ts';

const load = async (name: string) => {
  const b = readFileSync(new URL(`../../assets/models/playground/${name}.glb`, import.meta.url));
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '');
};
const meshes = (o: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  o.traverse((m) => { if (m instanceof THREE.Mesh) out.push(m); });
  return out;
};
/** Every corner as it is drawn, in the clip `name` at `t`. */
function corners(scene: THREE.Object3D, clips: THREE.AnimationClip[], name: string, t: number): string[] {
  const mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(THREE.AnimationClip.findByName(clips, name)!).play();
  mixer.setTime(t);
  scene.position.set(3, 0, -2);
  scene.rotation.y = 0.7;
  scene.scale.setScalar(1.32);
  scene.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  return meshes(scene).flatMap((m) => {
    const n = m.geometry.getAttribute('position').count;
    return Array.from({ length: n }, (_, i) => m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).toArray().map((x) => (Math.round(x * 1000) / 1000 + 0).toFixed(3)).join(' '));
  }).sort();
}

it.each([['pet-vosje', 7, 2], ['pet-egel', 6, 1]])('%s: %i meshes become %i, and every clip still looks the same', async (file, before, after) => {
  const loose = await load(file), one = await load(file);
  oneSkin(one.scene);
  expect([meshes(loose.scene).length, meshes(one.scene).length]).toEqual([before, after]);
  for (const clip of ['idle', 'move', 'happy']) {
    const [a, b] = [loose, one].map((m) => corners(m.scene, m.animations, clip, 0.31).map((s) => s.split(' ').map(Number)));
    expect(b!.length).toBe(a!.length);
    const sum = (list: number[][]): number[] => [0, 1, 2].map((k) => list.reduce((s, p) => s + p[k]!, 0) / list.length);
    sum(a!).forEach((x, k) => expect(sum(b!)[k]).toBeCloseTo(x, 3));
    const size = (list: number[][]): number[] => [0, 1, 2].flatMap((k) => [Math.min(...list.map((p) => p[k]!)), Math.max(...list.map((p) => p[k]!))]);
    size(a!).forEach((x, k) => expect(size(b!)[k]).toBeCloseTo(x, 2));
  }
});
