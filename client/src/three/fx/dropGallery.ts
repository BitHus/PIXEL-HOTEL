// Dev only (three-drops.html, not in the build): one row per rank of the ground-drop models (mine/mineMobs3d.ts dropModel + fx/dropShapes.ts)
// on a dark floor, at about the size they have in a room on a phone. ?items=a,b picks the items.
import * as THREE from 'three';
import type { Rank } from '@pixel-hotel/shared';
import { dropModel } from '../mine/mineMobs3d.ts';

const items = (new URLSearchParams(location.search).get('items') ?? 'dirt,planks,stone,brick,turnip_seed,turnip,carrot,wood,copper_ore,iron_ore,copper_bar,crystal,cloth,bone,gold,gem,mudfin,root_ale,roasted_turnip').split(',');
const ranks: Rank[] = ['common', 'rare', 'ultra_rare', 'legendary'];
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#262b44');
scene.add(new THREE.HemisphereLight('#ffe0b0', '#3a2a3a', 1.1));
const sun = new THREE.DirectionalLight('#fff0d0', 1.6);
sun.position.set(-3, 6, 4);
scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#733e39', roughness: 0.9 }));
scene.add(floor);
const spin: THREE.Object3D[] = [];
items.forEach((id, i) => ranks.forEach((r, j) => {
  const g = dropModel(id, r);
  g.scale.setScalar(1.5);
  g.position.set((i - (items.length - 1) / 2) * 0.62, 0, (j - 1.5) * 0.7);
  scene.add(g);
  const c = g.getObjectByName('chunk');
  if (c) { c.rotation.y = 0.6 + i * 0.4; spin.push(c); }
}));
const span = items.length * 0.62 + 0.6;
const aspect = innerWidth / innerHeight;
const half = Math.max(span / 2, 2.2 * aspect);
const cam = new THREE.OrthographicCamera(-half, half, half / aspect, -half / aspect, 0.1, 100);
cam.position.set(0, 7, 7);
cam.lookAt(0, 0.1, 0);
const turn = new URLSearchParams(location.search).get('still') !== '1';
renderer.setAnimationLoop((t) => {
  if (turn) for (const c of spin) c.rotation.y += 0.01;
  void t;
  renderer.render(scene, cam);
});
(window as unknown as { __ready: boolean }).__ready = true;
