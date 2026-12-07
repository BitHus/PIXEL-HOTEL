// WT1 FARM POND (owner 7 Dec: water looks beautiful everywhere, the farm too): a small duck-pond on the island beside the field (outside
// the fence, never on a cell you farm or walk), with the game's ONE water look (fx/waterLook3d.ts): a dark mud bed, the water blob with
// its soft shore, a ring of bank stones and a clump of reeds. 4 draw calls, about 120 triangles. Scenery only: no rules, not tappable.
import * as THREE from 'three';
import { hex, mat } from '../kit.ts';
import { createWaterLook, tagWater, waterBlob, type WaterLook } from '../fx/waterLook3d.ts';
import { hash2, instanced, placeAt } from './outdoorKit.ts';

/** Where the pond lies (units; the field runs 0..w, 0..h) and its half sizes. */
export function farmPondSpot(_w: number, h: number): { x: number; z: number; rx: number; rz: number } {
  return { x: -2.3, z: h * 0.45, rx: 1.5, rz: 1.1 };
}

/** True when (x, z) is too near the pond for scenery trees and tufts (they would stand in the water). */
export function nearFarmPond(w: number, h: number, x: number, z: number): boolean {
  const p = farmPondSpot(w, h);
  return Math.hypot((x - p.x) / (p.rx + 1.1), (z - p.z) / (p.rz + 1.1)) < 1;
}

export function buildFarmPond(group: THREE.Object3D, w: number, h: number): WaterLook {
  const p = farmPondSpot(w, h);
  // The bed: a dark muddy blob a little wider than the water (the bank's wet edge shows round it).
  const bed = waterBlob(p.x, 0.0, p.z, p.rx + 0.18, p.rz + 0.16, 16, 0.3, 3);
  const bedGeo = new THREE.BufferGeometry();
  bedGeo.setAttribute('position', new THREE.Float32BufferAttribute(bed.pos, 3));
  bedGeo.setAttribute('normal', new THREE.Float32BufferAttribute(bed.pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  bedGeo.setIndex(bed.idx);
  const bedMesh = new THREE.Mesh(bedGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(hex('pine')).lerp(new THREE.Color(hex('walnut')), 0.45), roughness: 1 }));
  bedMesh.receiveShadow = true;
  group.add(bedMesh);
  // The water.
  const look = createWaterLook({ key: 'blob', vDecl: 'attribute float aShore;\nvarying float vShore;', vBody: 'vShore = aShore;', fDecl: 'varying float vShore;', fBody: 'wShore = vShore;\n    wDeep = clamp(vShore * 1.1, 0.0, 1.0);' });
  const blob = waterBlob(p.x, 0.035, p.z, p.rx, p.rz, 16, 0.3, 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(blob.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(blob.pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute(blob.shore, 1));
  geo.setIndex(blob.idx);
  geo.computeBoundingSphere();
  const water = tagWater(new THREE.Mesh(geo, look.material));
  water.name = 'farm-pond';
  water.renderOrder = 1;
  water.receiveShadow = true;
  group.add(water);
  // Bank stones round the rim (light from the top-left: pale tops on the steel ones), one instanced mesh.
  const stones: THREE.Matrix4[] = [];
  const tones: string[] = [];
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + hash2(i, 1, 77) * 0.3;
    if (a > 0.3 && a < 1.2) continue; // a gap where the reeds stand
    const k = 1 - 0.3 * 0.5 * (0.5 + 0.5 * Math.sin(a * 3 + 3 * 1.7) * Math.cos(a * 2 - 3));
    const r = 0.1 + hash2(i, 2, 77) * 0.09;
    stones.push(placeAt(p.x + Math.sin(a) * (p.rx + 0.14) * k, r * 0.35, p.z + Math.cos(a) * (p.rz + 0.12) * k, r * 1.3, r * 0.8, r, hash2(i, 3, 77) * 6));
    tones.push(hash2(i, 4, 77) > 0.6 ? hex('silver') : hash2(i, 4, 77) > 0.25 ? hex('steel') : hex('slate'));
  }
  group.add(instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), stones, tones));
  // A clump of reeds on the gap side, leaning a little.
  const reeds: THREE.Matrix4[] = [];
  for (let i = 0; i < 7; i++) {
    const a = 0.75 + (hash2(i, 5, 77) - 0.5) * 0.6;
    const d = 0.78 + hash2(i, 6, 77) * 0.18;
    reeds.push(placeAt(p.x + Math.sin(a) * p.rx * d, 0, p.z + Math.cos(a) * p.rz * d, 1, 0.6 + hash2(i, 7, 77) * 0.5, 1, 0, (hash2(i, 8, 77) - 0.5) * 0.35));
  }
  const reed = new THREE.CylinderGeometry(0.014, 0.024, 0.7, 4);
  reed.translate(0, 0.35, 0);
  group.add(instanced(reed, mat('forest'), reeds));
  return look;
}
