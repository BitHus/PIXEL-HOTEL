// SQ4 CASTLE FRONT: its triangle count (it bakes into the town: plates and open 8-sided rounds), its place from the DATA (the gate at
// TOWN.exits north, the hotel door in square.hotelDoor) and the cells it blocks. Headless: no WebGL, no canvas.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, onSquareHotelDoor, SQUARE_HOTEL_DOOR, squareGrid, squareHotelArrival, squarePath, squareScene, squareArrival, TOWN } from '@pixel-hotel/shared';
import { bakeParts, freeTemplate } from './squareBake.ts';
import { buildCastleFront, castleBraziers, DRUM, type CastleFrontAt } from './castleFront3d.ts';

const gateCol = TOWN.exits.find((e) => e.id === 'north')!.col;
const at: CastleFrontAt = { gateX: gateCol };

function build(a: CastleFrontAt): { tris: number; glowTris: number; box: THREE.Box3 } {
  const t = new THREE.Group();
  buildCastleFront(t, a);
  t.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(t);
  const b = bakeParts(t);
  freeTemplate(t);
  const tris = b.solid.reduce((n, p) => n + p.geo.getAttribute('position').count / 3, 0);
  const glowTris = b.glow ? b.glow.getAttribute('position').count / 3 : 0;
  return { tris, glowTris, box };
}

describe('SQ4 castle front', () => {
  it('stays inside its triangle budget (the whole front, baked)', () => {
    const b = build(at);
    console.info('castle front tris', { solid: b.tris, glow: b.glowTris });
    // 29 DEC: only the gate's grille, two torches, the well and the weapon rack are left here (castleModel3d.test.ts, hotelModel3d.test.ts have the
    // rest), so this cap came DOWN from 2,300.
    expect(b.tris + b.glowTris).toBeLessThan(700);
  });

  it('stands where the data puts it: the gate at the north exit, the hotel door five cells west of it', () => {
    expect(gateCol).toBe(24);
    expect(gateCol - (SQUARE_HOTEL_DOOR.col + SQUARE_HOTEL_DOOR.w / 2)).toBe(5);
    const b = build(at);
    expect(b.box.max.z).toBeLessThan(1.6); // nothing of it stands out in the square past the first row
    const moved = build({ ...at, gateX: at.gateX + 3 }); // moved by data, it follows
    expect(moved.box.min.x).toBeCloseTo(b.box.min.x + 3, 1);
  });

  it('the torches flank the gate', () => {
    const [l, r] = castleBraziers(at.gateX);
    expect(l!.x + r!.x).toBeCloseTo(2 * at.gateX, 5);
    expect(l!.z).toBeGreaterThan(0);
  });

  it('the hotel door is reachable from the arch and its arrival cell is free; the shut gate is plain floor in front of the portcullis', () => {
    const scene = squareScene();
    const grid = squareGrid(scene);
    const arr = squareHotelArrival();
    expect(grid.blocked[Math.floor(arr.y / BUILD_CELL) * grid.cols + Math.floor(arr.x / BUILD_CELL)]).toBeFalsy();
    const door = { x: (SQUARE_HOTEL_DOOR.col + 1) * BUILD_CELL, y: BUILD_CELL / 2 };
    expect(onSquareHotelDoor(door)).toBe(true);
    expect(squarePath(scene, squareArrival(), door, grid)).not.toBeNull();
    // The cells under the drum towers are blocked; the two gate cells are not (you can stand at the portcullis).
    const blocked = (c: number): boolean => !!grid.blocked[c];
    for (const c of [gateCol - 3, gateCol - 2, gateCol + 1, gateCol + 2]) expect(blocked(c), `tower cell ${c}`).toBe(true);
    for (const c of [gateCol - 1, gateCol]) expect(blocked(c), `gate cell ${c}`).toBe(false);
  });
});
