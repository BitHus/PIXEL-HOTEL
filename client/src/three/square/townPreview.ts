// DEV ONLY (three-town.html, not in the build): the town alone under the stage's day light, for headless render sheets
// (e2e/tools/town-shots.mjs -> docs/art-sheets/town-city-*.png). ?at=c,r ?yaw=deg ?zoom=1 ?season=midwinter ?night=1 ?closed=1 ?fade=c,r (the
// avatar's cell for the house fade) ?run=seconds (let the town live that long first: walkers walk, pairs talk in bubbles). window.__town.shot({ at, yaw, zoom }) moves the camera and draws one frame.
import * as THREE from 'three';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { applyChange, createNewPlayer, getFurnitureType, saveKey, squareFestivalAt, squareRoom, squareScene, squareViewItems, toSaveText } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { YAW } from '../core/facing.ts';
import { furnitureModel } from '../models.ts';
import { freeYaw, itemPose3d } from '../room/itemPose.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { setSquareFestival } from './squareFestival3d.ts';
import { buildSquareLife } from './squareLife3d.ts';
import { windowCamera } from './squareQuadrants.ts';
import { buildSquareWorld } from './squareWorld3d.ts';
import { setTownAvatar } from './townFade3d.ts';
import { buildStalls } from './stalls3d.ts';

const q = new URLSearchParams(location.search);
const pair = (s: string | null, d: [number, number]): [number, number] => {
  const p = (s ?? '').split(',').map(Number);
  return p.length === 2 && p.every(Number.isFinite) ? [p[0]!, p[1]!] : d;
};

async function main(): Promise<void> {
  const night = q.get('night') === '1';
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = night ? 1.25 : 1;
  renderer.setSize(innerWidth, innerHeight);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(night ? '#141a33' : '#8fc9ee');
  const hemi = new THREE.HemisphereLight(night ? '#6f7fc4' : '#fff4e0', night ? '#2a1a24' : '#8a6a4a', night ? 1.5 : 1.7);
  const sun = new THREE.DirectionalLight(night ? '#8ea4ff' : '#ffe9c2', night ? 1.1 : 2.4);
  sun.castShadow = true;
  sun.shadow.camera.layers.enable(SHADOW_ONLY_LAYER); // the dolls' light shadow twins (people/blocky/dollShadow.ts)
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);

  const base = applyChange({ ...createNewPlayer(undefined, 0), playerCreated: true }, { reason: 'debug', gems: 500 }, 0)!;
  const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(base, 0) }), () => 1000, () => 0.5).api;
  const festival = squareFestivalAt(Date.UTC(2026, 6, 15), q.get('season'));
  setSquareFestival(festival);
  const k72 = q.get('kasteel') === '72';
  Object.assign(globalThis, { __k72: k72 });
  const world = buildSquareWorld(squareRoom());
  scene.add(world.group);
  if (k72) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { nearCut } = await import('../nature/paint3d.ts');
    const g = await new GLTFLoader().loadAsync('/k72/kasteel.glb');
    const whole = new THREE.MeshStandardMaterial().copy((g.scene.getObjectByName('poort') as THREE.Mesh).material as THREE.MeshStandardMaterial);
    whole.map!.anisotropy = 4;
    const cut = whole.clone();
    cut.shadowSide = THREE.DoubleSide;
    cut.onBeforeCompile = (s) => {
      s.uniforms.uCut = { get value() { return nearCut(); } };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = (modelMatrix * vec4(position, 1.0)).y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;\nuniform float uCut;').replace('#include <color_fragment>', '#include <color_fragment>\nif (uCut < 90.0 && vH > uCut - 0.55) discard;');
    };
    const put = (n: string, x: number, z: number, k = 1, turn = 0): void => {
      const m = new THREE.Mesh((g.scene.getObjectByName(n) as THREE.Mesh).geometry, n === 'voet' ? whole : cut);
      m.position.set(x, 0, z);
      m.scale.setScalar(k);
      m.rotation.y = turn;
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
    };
    put('poort', 24, -0.35);
    put('burcht', 24.77, -6.9);
    put('toren', -1.6, -0.6);
    put('toren', 49.6, -0.6, 1, 0.8);
    put('toren', 19.5, -9.1, 1.12, 0.4);
    for (const x of [-4, 12, 36, 52]) put('toren_ver', x, -16.3);
    const { portcullis } = await import('./buildingParts3d.ts');
    const iron = new THREE.Group();
    portcullis(iron, 24, -0.1, 1.86, 2.0, q.get('open') === '1' ? 1.7 : 0);
    if (q.get('still') === '1' || Number(q.get('yaw') ?? 45) < 90) scene.add(iron);
    put('muur_west', 0, -0.6);
    put('muur_oost', 0, -0.6);
    put('muur_achter', 0, -16.3);
    put('voet', 0, -0.6);
  }
  world.night?.(night); // WT1: the water's night look
  // SQ5: ?closed=1 shows the tavern front's board on CLOSED.
  const v = await api.getSquare();
  const stalls = buildStalls(scene, { ...v, festival, tavern: { ...v.tavern, open: q.get('closed') !== '1' } });
  const life = buildSquareLife(scene, squareScene(), 1, null, {});
  // SQ1: the registered pieces the room view draws in the game (the plaza benches), placed the room view's way.
  const room = squareRoom();
  for (const item of squareViewItems(squareScene())) {
    const type = getFurnitureType(item.typeId);
    const model = furnitureModel(item.typeId, type.w, type.d);
    const p = itemPose3d(room, item, type, null);
    model.position.set(p.x, p.y, p.z);
    model.rotation.y = freeYaw(YAW[item.facing], item.rot);
    scene.add(model);
  }
  if (q.get('pop')) {
    const { doll } = await import('../shots/scaleSheet.ts');
    const [px, pz] = pair(q.get('pop'), [24, 2.6]);
    const d = doll();
    d.position.set(px, 0, pz);
    scene.add(d);
  }
  let camera = windowCamera({ x: 24, z: 30 }, Math.PI / 4, 1, innerWidth / innerHeight);
  const shot = (o: { at?: [number, number]; yaw?: number; zoom?: number; fade?: [number, number] | null; clear?: number | null }): void => {
    const at = o.at ?? [24, 30];
    const yaw = ((o.yaw ?? 45) * Math.PI) / 180;
    camera = windowCamera({ x: at[0], z: at[1] }, yaw, o.zoom ?? 1, innerWidth / innerHeight);
    sun.target.position.set(at[0], 0, at[1]);
    sun.position.set(at[0] - 14, 24, at[1] + 10);
    sun.target.updateMatrixWorld();
    const g = { x: Math.sin(yaw), z: Math.cos(yaw) };
    setTownAvatar(o.fade ? { x: o.fade[0] + 0.5, z: o.fade[1] + 0.5 } : null);
    const frames = 40 + Math.round(Math.max(0, Number(q.get('run') ?? 0)) * 30);
    for (let i = 0; i < frames; i++) {
      world.animate(i / 30);
      if (q.get('still') === '1') world.cutaway(0, 1, 1); else world.cutaway(g.x, g.z, 1 / 30);
      stalls.update(1 / 30, i / 30);
      life.update(1 / 30, i / 30);
    }
    // `clear` = cut away everything nearer to the camera than this many cells before the spot (houses in front of a stall).
    renderer.clippingPlanes = o.clear ? [new THREE.Plane(new THREE.Vector3(-g.x, 0, -g.z), at[0] * g.x + at[1] * g.z + o.clear)] : [];
    renderer.render(scene, camera);
  };
  shot({ at: pair(q.get('at'), [24, 30]), yaw: Number(q.get('yaw') ?? 45), zoom: Number(q.get('zoom') ?? 1), fade: q.get('fade') ? pair(q.get('fade'), [24, 30]) : null });
  Object.assign(window, { __town: { shot, renderer, scene, info: () => renderer.info.render } });
  document.title = 'town-ready';
}
void main();
