// DEV-ONLY 3D avatar gallery (client/three-avatars.html; vite build only builds index.html, so it never ships).
// Every hair, top, bottoms, hat, outer and role, plus the poses, seen with the game camera (orthographic 2:1 iso, yaw 45, 30 down).
// ?turn=0..3 ?zoom=N ?night=1 ?rows=hair,top,bottoms,hat,outer,role,pose ?guest=N (base look) ?yaw=deg ?pitch=deg
import * as THREE from 'three';
import { CLOTHING, guestLook } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { Character, type Gesture, type Look } from '../character.ts';
import { lookOf } from './look3d.ts';
import { ROLES, roleLook } from './roles3d.ts';

const params = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const night = params.get('night') === '1';
scene.background = new THREE.Color(night ? '#141a33' : '#3a4466');
const hemi = new THREE.HemisphereLight(night ? '#6f7fc4' : '#fff4e0', night ? '#2a1a24' : '#8a6a4a', night ? 1.1 : 1.6);
const sun = new THREE.DirectionalLight(night ? '#8ea4ff' : '#ffe9c2', night ? 0.6 : 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(hemi, sun, sun.target);

const base: Look = { ...lookOf(guestLook(Number(params.get('guest') ?? 3))) };
delete base.hat;
const rowsWanted = (params.get('rows') ?? 'hair,top,bottoms,hat,outer,role,pose').split(',');
const people: Character[] = [];
const labels: { el: HTMLElement; at: THREE.Vector3 }[] = [];
const lblRoot = document.getElementById('labels')!;
let row = 0;
function addRow(items: { name: string; look: Look; act?: (c: Character) => void }[]): void {
  items.forEach((it, i) => {
    const c = new Character(it.look, { x: i * 48, y: row * 80 }, 40, i + row * 7);
    it.act?.(c);
    scene.add(c.root);
    people.push(c);
    const el = document.createElement('div');
    el.className = 'lbl';
    el.textContent = it.name;
    lblRoot.appendChild(el);
    labels.push({ el, at: new THREE.Vector3((i * 48) / 32, 0, (row * 80) / 32 + 0.6) });
  });
  row++;
}
const ids = (slot: string): string[] => CLOTHING.filter((c) => c.slot === slot).map((c) => c.id);
if (rowsWanted.includes('hair')) addRow(ids('hair').map((id) => ({ name: id, look: { ...base, hairStyle: id } })));
if (rowsWanted.includes('top')) addRow(ids('top').map((id) => ({ name: id, look: { ...base, top: id } })));
if (rowsWanted.includes('bottoms')) addRow(ids('bottoms').map((id) => ({ name: id, look: { ...base, bottoms: id } })));
if (rowsWanted.includes('hat')) addRow(ids('hat').map((id) => ({ name: id, look: { ...base, hat: id } })));
if (rowsWanted.includes('outer')) addRow(ids('outer').map((id) => ({ name: id, look: { ...base, outer: id } })));
if (rowsWanted.includes('role')) addRow(Object.keys(ROLES).map((id) => ({ name: id, look: roleLook(id) })));
if (rowsWanted.includes('pose')) {
  const g = (x: Gesture) => (c: Character) => c.gesture(x);
  addRow([
    { name: 'idle', look: base },
    { name: 'walk', look: base, act: (c) => c.walk([c.pos, { x: c.pos.x, y: c.pos.y + 100000 }]) },
    { name: 'sit', look: base, act: (c) => c.sit(c.pos, 0) },
    { name: 'lie', look: base, act: (c) => c.lie(c.pos, 0) },
    { name: 'carry', look: base, act: (c) => c.carry(true) },
    { name: 'wave', look: base, act: g('wave') },
    { name: 'cheer', look: base, act: g('cheer') },
    { name: 'eat', look: base, act: (c) => { c.sit(c.pos, 0); c.gesture('eat'); } },
    { name: 'drink', look: { ...base, held: 'mug' }, act: g('drink') },
    { name: 'happy', look: base, act: (c) => c.setMood('happy') },
    { name: 'sad', look: base, act: (c) => c.setMood('sad') },
  ]);
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const PITCH = Number(params.get('pitch') ?? 30) * (Math.PI / 180);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 400);
const turn = Number(params.get('turn') ?? 0);
const yaw = (Number(params.get('yaw') ?? 45) * Math.PI) / 180 + (turn * Math.PI) / 2;
const zoom = Number(params.get('zoom') ?? 60);
const target = new THREE.Vector3(Number(params.get('cx') ?? 6), 0.8, Number(params.get('cz') ?? (row * 80) / 64));
const v = new THREE.Vector3();
const clock = new THREE.Clock();
function frame(): void {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  renderer.setSize(innerWidth, innerHeight);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(yaw) * Math.cos(PITCH));
  camera.position.copy(target).addScaledVector(dir, 100);
  camera.lookAt(target);
  Object.assign(camera, { left: -innerWidth / zoom / 2, right: innerWidth / zoom / 2, top: innerHeight / zoom / 2, bottom: -innerHeight / zoom / 2 });
  camera.updateProjectionMatrix();
  sun.position.copy(target).add(new THREE.Vector3(Math.sin(yaw - 0.9) * 20, 30, Math.cos(yaw - 0.9) * 20));
  sun.target.position.copy(target);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
  sun.shadow.camera.updateProjectionMatrix();
  for (const c of people) {
    c.update(dt, t);
    if (c.walking) c.pos = { ...c.pos, y: Math.round(c.pos.y / 80) * 80 }; // walks on the spot (treadmill)
  }
  renderer.render(scene, camera);
  for (const l of labels) {
    v.copy(l.at).project(camera);
    l.el.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px) translate(-50%, 0)`;
  }
  requestAnimationFrame(frame);
}
frame();
