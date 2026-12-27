// Owner 4 Dec: no bald-looking heads and no doll standing inside a stall. Every seller and townsperson wears a hat; the seller stands
// free in front of its goods; no townsfolk stop, stander cell or arrival cell is a blocked cell (a stall, a yard, a house, a prop).
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, folkStops, guestLook, SQUARE_FOLK_MAX, squareFolk, squareGrid, squareScene, STALLS, sellerSpot, stallCells, stallFrontCells, TOWN } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { bakeStall } from './stallBake.ts';
import { sellerLook, TOWN_HATS, townLook3d } from './townDress3d.ts';

/** Half a doll's width (its body; world units = cells). */
const DOLL_HALF = 0.22;

describe('town dress and doll spots', () => {
  it('every seller wears a hat that is not a bare crown', () => {
    for (const s of STALLS) {
      const hat = sellerLook(s.seller.role).hat;
      expect(hat, s.id).toBeTruthy();
      expect(['flower_crown', 'circlet']).not.toContain(hat);
    }
  });

  it('every townsperson wears a hat, whatever its look', () => {
    for (let seed = 0; seed < 400; seed++) {
      const hat = townLook3d(guestLook(1000 + seed * 37), seed).hat;
      expect(hat, `seed ${seed}`).toBeTruthy();
      expect(hat).not.toBe('flower_crown');
    }
    for (let day = 0; day < 5; day++) squareFolk(day).forEach((f, i) => expect(townLook3d(guestLook(f.look), f.look + i).hat).toBeTruthy());
    expect(SQUARE_FOLK_MAX).toBeGreaterThan(0);
    expect(new Set(TOWN_HATS).size).toBeGreaterThanOrEqual(5);
  });

  it('TOWN MARKET 27 DEC: a seller stands in none of its goods, and nothing of its own stall hides its face from the front', () => {
    const TAN = Math.tan(Math.PI / 6); // the camera looks down at 30 degrees
    for (const s of STALLS) {
      const mesh = new THREE.Mesh(bakeStall(s.id).solid!, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      const pos = mesh.geometry.getAttribute('position');
      const up = s.stand.up ?? 0;
      for (let i = 0; i < pos.count; i += 3) {
        const [x, y, z] = [0, 1, 2].reduce((a, k) => [a[0]! + pos.getX(i + k) / 3, a[1]! + pos.getY(i + k) / 3, a[2]! + pos.getZ(i + k) / 3], [0, 0, 0]) as [number, number, number];
        if (y < up + 0.25 || y > up + 1.4) continue;
        expect(Math.max(Math.abs(x - s.stand.x), Math.abs(z - s.stand.z)), `${s.id} goods at ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`).toBeGreaterThan(DOLL_HALF);
      }
      // From the first view (south-east) and a quarter to the left: every corner but the two behind the stall.
      for (const [dx, dz] of [[1, 1], s.face === 'right' ? [1, -1] : [-1, 1]] as const) {
        const ray = new THREE.Raycaster(new THREE.Vector3(s.stand.x, up + 1.1, s.stand.z), new THREE.Vector3(dx, Math.SQRT2 * TAN, dz).normalize());
        expect(ray.intersectObject(mesh).length, `${s.id} seen from ${dx},${dz}`).toBe(0);
      }
    }
  });

  it('no townsfolk stop, stander cell or customer cell is a blocked cell', () => {
    const scene = squareScene();
    const grid = squareGrid(scene);
    const blocked = (c: number, r: number): boolean => c < 0 || r < 0 || c >= grid.cols || r >= grid.rows || !!grid.blocked[r * grid.cols + c];
    for (const stop of folkStops()) expect(blocked(Math.floor(stop.at.x / BUILD_CELL), Math.floor(stop.at.y / BUILD_CELL)), `stop ${stop.at.x},${stop.at.y}`).toBe(false);
    for (const st of TOWN.standers) for (const [c, r] of st.cells) expect(blocked(c, r), st.id).toBe(false);
    for (const s of STALLS) for (const f of stallFrontCells(s)) expect(blocked(f.c, f.r), `${s.id} customer row`).toBe(false);
    // The stall itself IS blocked: nobody walks through a table or a boat.
    for (const s of STALLS) {
      const { c, r, w, d } = stallCells(s);
      for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) expect(blocked(c + i, r + k), s.id).toBe(true);
      expect(blocked(Math.floor(sellerSpot(s).x), Math.floor(sellerSpot(s).z)), `${s.id} seller`).toBe(true);
    }
  });
});
