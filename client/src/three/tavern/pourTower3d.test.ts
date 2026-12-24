import * as THREE from 'three';
import { expect, it } from 'vitest';
import { PourTower3d, TOWER_H, type TowerLook } from './pourTower3d.ts';

const LOOK: TowerLook = { standUid: 3, item: 'root_ale', level: 0.5, band: { bottom: 70, height: 15 }, previous: null, phase: 'filling', run: true, spit: false, keg: 0.6 };

it('the gauge stands on the tap itself, wherever the stand is and however it is turned, and sinks away after the pour', () => {
  const scene = new THREE.Scene();
  const stand = new THREE.Group();
  stand.position.set(4, 1, 7);
  stand.rotation.y = 1.2;
  scene.add(stand);
  const tower = new PourTower3d(scene, (uid) => (uid === 3 ? stand : undefined), (p) => ({ x: p.x * 60, y: 600 - p.y * 60 }));
  tower.draw(LOOK, 1000);
  let r = null;
  for (let i = 1; i < 12; i++) r = tower.draw(LOOK, 1000 + i * 40);
  // On the tap's column, no gap: its foot is the column's top.
  const column = stand.localToWorld(new THREE.Vector3(0, 0.71, -0.12));
  expect(tower.root.position.distanceTo(column)).toBeLessThan(1e-6);
  expect(r!.bottom - r!.top).toBeGreaterThan(TOWER_H * 60);
  let calls = 0;
  let tris = 0;
  tower.root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g) return;
    calls++;
    tris += (g.index ?? g.getAttribute('position')!).count / 3;
  });
  expect(calls).toBe(3);
  expect(tris).toBeLessThan(900);
  for (let i = 0; i < 12; i++) r = tower.draw(null, 1500 + i * 40);
  expect(r).toBeNull();
  expect(tower.root.visible).toBe(false);
});
