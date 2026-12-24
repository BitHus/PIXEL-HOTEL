// Dev only (three-metals.html, not in the build): the six metals as in the owner's sheet: a row per metal; the bar from 4 sides, the stack, the
// ore in the hand from 2 sides and the vein in the rock from 2 sides.
import * as THREE from 'three';
import type { MineBlockId } from '@pixel-hotel/shared';
import { nodeGeometry, nodeMaterial } from '../mine/caveNodes.ts';
import { mineBandAt } from '../mine/mineBand.ts';
import { buildStall } from '../square/stallModels3d.ts';
import { METAL_IDS, barGeometry, barStackGeometry, metalMaterial, oreGeometry } from '../models/metals3d.ts';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfcfd4');
scene.add(new THREE.HemisphereLight('#ffffff', '#8a8a96', 1.7));
const sun = new THREE.DirectionalLight('#ffffff', 2);
sun.position.set(-4, 7, 5);
scene.add(sun);
const cam = new THREE.OrthographicCamera(-2.45, 2.45, (2.45 * innerHeight) / innerWidth, (-2.45 * innerHeight) / innerWidth, 0.1, 50);
const tilt = Math.PI / 6;
const up = new THREE.Vector3(0, Math.cos(tilt), -Math.sin(tilt));
cam.position.set(0, 20 * Math.sin(tilt), 20 * Math.cos(tilt));
cam.lookAt(0, 0, 0);
METAL_IDS.forEach((id, row) => {
  const put = (g: THREE.BufferGeometry, m: THREE.Material, col: number, turn: number, k: number): void => {
    const o = new THREE.Mesh(g, m);
    o.position.copy(up).multiplyScalar((2.5 - row) * 0.52 - 0.14).setX((col - 4) * 0.53);
    o.rotation.y = (turn * Math.PI) / 180;
    o.scale.setScalar(k);
    scene.add(o);
  };
  [35, 125, 215, 305].forEach((turn, i) => put(barGeometry(id), metalMaterial(id), i, turn, 1.1));
  put(barStackGeometry(id), metalMaterial(id), 4, 35, 0.9);
  put(oreGeometry(id), metalMaterial(id), 5, 0, 1.1);
  put(oreGeometry(id), metalMaterial(id), 6, 180, 1.1);
  const rock = nodeGeometry((id === 'gold' ? 'gold_rock' : id) as MineBlockId, mineBandAt(4));
  put(rock, nodeMaterial(0), 7, 0, 0.42);
  put(rock, nodeMaterial(0), 8, 180, 0.42);
});
// ?stall: the smith's stall alone, close by.
if (new URLSearchParams(location.search).has('stall')) {
  for (const o of scene.children.filter((c) => (c as THREE.Mesh).isMesh)) scene.remove(o);
  const t = new THREE.Group();
  buildStall(t, 'square_anvil');
  t.position.set(-1.5, -1.3, -0.9);
  scene.add(t);
}
renderer.render(scene, cam);
document.title = `ready ${METAL_IDS.map((id) => `${id} ${barGeometry(id).getAttribute('position').count / 3}/${oreGeometry(id).getAttribute('position').count / 3}`).join(', ')}`;
