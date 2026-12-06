// HOUSE LOOK v2 (owner 4 Dec): the landmarks stand out over the roofs, and the richer houses still cost fewer triangles than before.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TOWN, townFacades } from '@pixel-hotel/shared';
import { facadeBox, houseFacade } from './townHouses3d.ts';

const tris = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

function built(i: number): { top: number; tris: number } {
  const g = new THREE.Group();
  houseFacade(g, TOWN.buildings[i]!, townFacades()[i]!, false);
  g.updateMatrixWorld(true);
  let n = 0;
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) n += tris((o as THREE.Mesh).geometry as THREE.BufferGeometry);
  });
  return { top: new THREE.Box3().setFromObject(g).max.y, tris: n };
}

describe('HOUSE LOOK v2', () => {
  const looks = townFacades();

  it('the three landmarks rise well over their own ridge (a turret, a belfry with a spire, a cross gable) and stay under 7', () => {
    TOWN.buildings.forEach((b, i) => {
      const l = looks[i]!.landmark;
      if (!l) return;
      const { top } = built(i);
      expect(top, b.name).toBeLessThan(7);
      expect(top, b.name).toBeGreaterThan(facadeBox(b).ridgeY + (l === 'guild' ? 0.1 : 1.0));
    });
    // The bell tower is the tallest thing in town.
    const tops = TOWN.buildings.map((_b, i) => built(i).top);
    const tower = TOWN.buildings.findIndex((_b, i) => looks[i]!.landmark === 'tower');
    expect(Math.max(...tops)).toBe(tops[tower]);
  });

  it('a house stays cheap: on average under 400 triangles (it was about 430 before the v2 roofs), no house over 700', () => {
    // SQ5: your tavern is the town's landmark front (its own cap below 700, counted in squareTris); the average is the other houses'.
    const houses = TOWN.buildings.map((b, i) => ({ b, n: built(i).tris }));
    const all = houses.filter((h) => h.b.typeId !== 'town_tavern').map((h) => h.n);
    expect(all.reduce((a, b) => a + b, 0) / all.length).toBeLessThan(400);
    for (const h of houses) expect(h.n, h.b.name).toBeLessThan(700);
  });
});
