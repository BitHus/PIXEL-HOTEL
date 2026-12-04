// OUTSKIRTS (owner 4 Dec): normal-size town houses outside the walls instead of miniature roofs; the town inside keeps fewer houses.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { facadeLook, TOWN } from '@pixel-hotel/shared';
import { facadeBox, houseFacade } from './townHouses3d.ts';
import { landBlocked, roadSeed, roadSway } from './townLandscape3d.ts';
import { OUTSKIRT_GAP, outskirtHouses } from './townOutskirts.ts';

const W = 48;
const H = 36;

describe('OUTSKIRTS: normal-size houses outside the walls', () => {
  const list = outskirtHouses(W, H, TOWN.exits);

  it('one row on the south and both side walls, stable, about as many houses as left the inside', () => {
    expect(list.length).toBeGreaterThanOrEqual(12);
    expect(list.length).toBeLessThanOrEqual(24);
    for (const side of ['south', 'west', 'east'] as const) expect(list.filter((o) => o.side === side).length, side).toBeGreaterThanOrEqual(3);
    expect(outskirtHouses(W, H, TOWN.exits)).toEqual(list);
    expect(new Set(list.map((o) => o.b.name)).size).toBe(list.length);
  });

  it('every house is town-sized (whole cells, 3 to 5 wide, 1 or 2 floors) and stands outside the walls, near them', () => {
    for (const { side, b } of list) {
      for (const n of [b.col, b.row, b.w, b.d]) expect(Number.isInteger(n), b.name).toBe(true);
      expect(Math.min(b.w, b.d), b.name).toBeGreaterThanOrEqual(3);
      expect(Math.max(b.w, b.d), b.name).toBeLessThanOrEqual(5);
      expect([1, 2]).toContain(b.floors);
      if (side === 'south') {
        expect(b.row, b.name).toBeGreaterThanOrEqual(H + OUTSKIRT_GAP);
        expect(b.front).toBe('up');
      } else if (side === 'west') {
        expect(b.col + b.w, b.name).toBeLessThanOrEqual(-OUTSKIRT_GAP);
        expect(b.front).toBe('right');
      } else {
        expect(b.col, b.name).toBeGreaterThanOrEqual(W + OUTSKIRT_GAP);
        expect(b.front).toBe('left');
      }
      const v = Math.max(-b.col - b.w, b.col - W, b.row - H);
      expect(v, b.name).toBeLessThanOrEqual(OUTSKIRT_GAP);
    }
  });

  it('no two houses touch, none stands on a road out of a gate, in the river, the fairground, an orchard or on a hill', () => {
    list.forEach(({ b }, i) => {
      for (const { b: o } of list.slice(i + 1)) {
        const apart = b.col + b.w + 1 <= o.col || o.col + o.w + 1 <= b.col || b.row + b.d + 1 <= o.row || o.row + o.d + 1 <= b.row;
        expect(apart, `${b.name} / ${o.name}`).toBe(true);
      }
      for (const [x, z] of [[b.col, b.row], [b.col + b.w, b.row], [b.col, b.row + b.d], [b.col + b.w, b.row + b.d]] as const) expect(landBlocked(x, z, W, H, TOWN.exits), b.name).toBe(false);
    });
    for (const e of TOWN.exits) {
      if (e.dir === 'up') continue;
      for (const { b } of list) {
        for (let v = OUTSKIRT_GAP; v <= OUTSKIRT_GAP + 5; v += 0.5) {
          const sway = roadSway(v, roadSeed(e));
          const p = e.dir === 'down' ? { x: e.col + sway, z: H + v } : e.dir === 'left' ? { x: -v, z: e.row + sway } : { x: W + v, z: e.row + sway };
          const inside = p.x > b.col - 1 && p.x < b.col + b.w + 1 && p.z > b.row - 1 && p.z < b.row + b.d + 1;
          expect(inside, `${b.name} on the ${e.id} road`).toBe(false);
        }
      }
    }
  });

  it('they are built by the town house builder: a real body and roof as big as a town house, finite everywhere', () => {
    list.forEach(({ b }, i) => {
      const g = new THREE.Group();
      houseFacade(g, b, facadeLook(b, 200 + i), false);
      g.updateMatrixWorld(true);
      let tris = 0;
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const geo = m.geometry as THREE.BufferGeometry;
        tris += (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
      });
      const bb = new THREE.Box3().setFromObject(g);
      for (const n of [bb.min.x, bb.max.x, bb.min.z, bb.max.z, bb.max.y]) expect(Number.isFinite(n), b.name).toBe(true);
      expect(tris, b.name).toBeGreaterThan(150);
      expect(tris, b.name).toBeLessThan(600);
      // As tall as a town house of its floors (wall + roof), on its own footprint (eaves may stand out a little).
      expect(bb.max.y, b.name).toBeGreaterThan(facadeBox(b).wallH + 0.5);
      expect(bb.min.x, b.name).toBeGreaterThan(b.col - 1.2);
      expect(bb.max.x, b.name).toBeLessThan(b.col + b.w + 1.2);
    });
  });
});
