import { expect, it } from 'vitest';
import * as THREE from 'three';
import { fitsHouse, houseMaterial, houseVertices } from './houseMaterial.ts';
import { mergeStatic } from './mergeStatic.ts';
import { RoomBatch } from './roomBatch.ts';

const part = (m: THREE.Material, x: number): THREE.Mesh => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m);
  o.position.x = x;
  return o;
};
const wood = new THREE.MeshStandardMaterial({ color: 0x884422, roughness: 0.85 });
const brass = new THREE.MeshStandardMaterial({ color: 0xffcc44, roughness: 0.4, metalness: 0.45 });
const ember = new THREE.MeshStandardMaterial({ color: 0xff8800, emissive: 0xff8800, emissiveIntensity: 1.4 });

it('puts every finish and glow of a group in one mesh, with the values in the vertices', () => {
  const g = new THREE.Group();
  g.add(part(wood, 0), part(brass, 2), part(ember, 4));
  mergeStatic(g, { house: true });
  expect(g.children).toHaveLength(1);
  const geo = (g.children[0] as THREE.Mesh).geometry;
  expect((g.children[0] as THREE.Mesh).material).toBe(houseMaterial());
  expect(geo.attributes.fin!.getX(36)).toBeCloseTo(0.4);
  expect(geo.attributes.fin!.getY(36)).toBeCloseTo(0.45);
  expect(geo.attributes.emi!.getX(0)).toBe(0);
  expect(geo.attributes.emi!.getX(72)).toBeCloseTo(1.4);
});

it('leaves glass, textures and live materials alone', () => {
  expect(fitsHouse(wood)).toBe(true);
  expect(fitsHouse(new THREE.MeshStandardMaterial({ transparent: true }))).toBe(false);
  expect(fitsHouse(new THREE.MeshStandardMaterial({ map: new THREE.Texture() }))).toBe(false);
  const live = new THREE.MeshStandardMaterial();
  live.userData.live = true;
  expect(fitsHouse(live)).toBe(false);
});

it('draws groups that move apart as one, follows their place and visibility, and gives them back', () => {
  const room = new THREE.Group();
  const [a, b] = [new THREE.Group(), new THREE.Group()];
  for (const g of [a, b]) {
    g.add(part(wood, 0));
    g.children[0]!.castShadow = false;
    mergeStatic(g, { house: true });
  }
  const batch = new RoomBatch(() => [a, b]);
  room.add(a, b, batch);
  room.updateMatrixWorld(true);
  expect(batch.children).toHaveLength(1);
  const drawn = batch.children[0] as THREE.BatchedMesh;
  expect(batch.drawnBy(drawn)).toHaveLength(2);
  const src = a.children[0] as THREE.Mesh;
  expect((src.material as THREE.Material).visible).toBe(false);
  expect(new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0)).intersectObject(src)).not.toHaveLength(0); // still tappable
  a.scale.y = 0.25;
  b.visible = false;
  room.updateMatrixWorld(true);
  expect(batch.drawnBy(drawn)).toHaveLength(1);
  expect(drawn.getMatrixAt(0, new THREE.Matrix4()).elements[5]).toBeCloseTo(0.25);
  batch.release();
  expect(src.material).toBe(houseMaterial());
  expect(batch.children).toHaveLength(0);
});

it('keeps own vertex colours under a vertex-colour material', () => {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(0.5), 3));
  houseVertices(g, new THREE.MeshStandardMaterial({ vertexColors: true }), false);
  expect(g.attributes.color!.getX(0)).toBe(0.5);
  expect(g.attributes.fin!.getZ(0)).toBe(0);
});
