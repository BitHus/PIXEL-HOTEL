import { expect, it } from 'vitest';
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { PAT } from '../nature/paint3d.ts';
import { contactShades, shadeSpotOf } from './contactShade.ts';
import { fitsHouse, houseMaterial, housePattern, housePatternAt, houseVertices } from './houseMaterial.ts';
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

it('paints boards along a beam, stone and plaster on big faces, and leaves small parts plain', () => {
  const p = (c: PaletteName, w: number, h: number, d: number, kind: 'shell' | 'furniture' = 'shell') => housePattern(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)), kind);
  expect(p('walnut', 2, 0.1, 0.1)).toBe(PAT.planks);
  expect(p('walnut', 0.1, 2, 0.1)).toBe(PAT.planks + 0.25);
  expect(p('walnut', 0.1, 0.1, 2)).toBe(PAT.planks + 0.5);
  expect(p('walnut', 0.1, 0.1, 0.1)).toBe(0);
  expect(p('tan', 1, 1.5, 0.2)).toBe(PAT.plaster + 0.25);
  expect(p('tan', 1, 0.8, 0.2)).toBe(PAT.stone + 0.25);
  expect(p('slate', 2, 1, 1, 'furniture')).toBe(0);
  expect(p('walnut', 1, 0.1, 2, 'furniture')).toBe(8 + PAT.planks + 0.5);
});

it('lays one soft patch under every standing piece, turned with it, and none under a rug', () => {
  const chair = new THREE.Group();
  chair.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.5).translate(0, 0.5, 0)));
  chair.position.set(3, 0, 4);
  chair.rotation.y = Math.PI / 2;
  const s = shadeSpotOf(chair, 0.01)!;
  expect([s.x, s.z, s.hw, s.hd].map((v) => Math.round(v * 100) / 100)).toEqual([3, 4, 0.5, 0.25]);
  const rug = new THREE.Group();
  rug.add(new THREE.Mesh(new THREE.BoxGeometry(2, 0.05, 1)));
  expect(shadeSpotOf(rug, 0)).toBeNull();
  const mesh = contactShades([s, { ...s, x: 6 }])!;
  mesh.geometry.computeBoundingBox();
  const b = mesh.geometry.boundingBox!;
  expect(b.max.z - b.min.z).toBeCloseTo(1.84); // the long side now lies along z, with a soft rim of 0.42
  expect(contactShades([])).toBeNull();
});

it('lays a soft strip along the foot of every wall that faces up on all four sides', () => {
  const sides = [[0, 1], [0, -1], [1, 0], [-1, 0]] as const;
  for (const [nx, nz] of sides) {
    const g = contactShades([], [{ x0: 0, z0: 0, x1: nz ? 4 : 0, z1: nx ? 4 : 0, nx, nz }])!.geometry;
    const p = (k: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(g.attributes.position!, g.index!.getX(k));
    for (let k = 0; k < g.index!.count; k += 3) expect(p(k + 1).sub(p(k)).cross(p(k + 2).sub(p(k))).y).toBeGreaterThan(0);
  }
});

it('paints seams that are clearly darker and boards that differ in tone', () => {
  const board = [0, 1, 2, 3].map((b) => housePatternAt(PAT.planks, b * 16 + 5, 60));
  expect(new Set(board).size).toBe(4);
  expect(housePatternAt(PAT.planks, 0, 60)).toBeLessThan(Math.min(...board) * 0.6);
  expect(housePatternAt(PAT.stone, 10, 0)).toBeLessThan(housePatternAt(PAT.stone, 10, 6) * 0.6);
});
