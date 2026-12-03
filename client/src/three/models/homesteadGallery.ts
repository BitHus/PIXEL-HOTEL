// DEV-ONLY (R4): a homestead composite for art review (three-models.html?homestead=1): a patch of realm ground in the realm colours
// (realm/realmLooks.ts kindColors: grass, path, sand, tilled, fence, cobble, moss, heath, water) with the WG2 trees and a few
// outdoor furniture pieces, so ground, crowns and props are judged together at phone scale. Never ships (vite builds index.html only).
import * as THREE from 'three';
import { kindColors } from '../realm/realmLooks.ts';
import { furnitureModel } from '../models.ts';
import { getFurnitureType } from '@pixel-hotel/shared';
import { treeMesh, type TreeArtKind } from './trees.ts';

export const HOMESTEAD_W = 12;
export const HOMESTEAD_D = 10;

const mats = new Map<string, THREE.Material[]>();
function blockMats(kind: string): THREE.Material[] {
  let m = mats.get(kind);
  if (m) return m;
  const c = kindColors(kind);
  const top = new THREE.MeshStandardMaterial({ color: new THREE.Color(c.top[0], c.top[1], c.top[2]), roughness: 0.95 });
  const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(c.side[0], c.side[1], c.side[2]), roughness: 0.95 });
  m = [side, side, top, side, side, side];
  mats.set(kind, m);
  return m;
}

/** The ground map: one char per cell (rows = z). g grass, p path, s sand, t tilled, f fence, c cobble, m moss, h heath, w water. */
const MAP = [
  'hhgggmmmggss',
  'hggggmmmgssw',
  'gggppppggssw',
  'ggppccccpgsw',
  'ggpcccccpgsw',
  'ffffppgggsww',
  'fttfppgggsww',
  'fttfppggggsw',
  'ffffppgggggs',
  'gggppppggggg',
];
const KIND: Record<string, string> = { g: 'grass', p: 't:path', s: 't:sand', t: 't:tilled', f: 't:fence', c: 't:cobble', m: 't:moss', h: 't:heath', w: 'water' };

export function homesteadGallery(scene: THREE.Scene, ox: number, oz: number): { tris: number } {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const water = new THREE.MeshStandardMaterial({ color: '#0099db', roughness: 0.3, transparent: true, opacity: 0.85 });
  MAP.forEach((row, z) => [...row].forEach((ch, x) => {
    const kind = KIND[ch]!;
    const isWater = kind === 'water';
    const h = kind === 't:fence' ? 1.5 : 1;
    const mesh = new THREE.Mesh(geo, isWater ? [water, water, water, water, water, water] : blockMats(kind));
    mesh.scale.y = isWater ? 0.85 : h;
    mesh.position.set(ox + x + 0.5, (isWater ? -0.15 : h - 1) - mesh.scale.y / 2, oz + z + 0.5);
    mesh.castShadow = !isWater;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }));
  const tree = (kind: TreeArtKind, x: number, z: number, s = 1): void => {
    const t = treeMesh(kind, 'full');
    t.position.set(ox + x + 0.5, 0, oz + z + 0.5);
    t.scale.setScalar(s);
    t.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(t);
  };
  tree('oak', 6, 0);
  tree('birch', 1, 2);
  tree('pine', 0, 9);
  tree('giant', 9, 8);
  tree('fruit', 7, 6);
  const piece = (id: string, x: number, z: number, rot = 0): void => {
    const t = getFurnitureType(id);
    const m = furnitureModel(id, t.w, t.d);
    m.position.set(ox + x + 0.5, 0, oz + z + 0.5);
    m.rotation.y = rot;
    scene.add(m);
  };
  piece('barrel', 3, 3);
  piece('crate', 8, 3);
  piece('lantern_post', 2, 4);
  piece('iron_brazier', 5, 2);
  piece('bench', 6, 9);
  piece('sign', 6, 4);
  piece('farm_barrel', 0, 4);
  return { tris: 0 };
}
