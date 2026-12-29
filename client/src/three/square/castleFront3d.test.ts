// SQ4 CASTLE FRONT: its triangle count (it bakes into the town: plates and open 8-sided rounds), its place from the DATA (the gate at
// TOWN.exits north, the guest wing at square.hotelDoor) and the cells it blocks. Headless: no WebGL, no canvas.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, onSquareHotelDoor, SQUARE_HOTEL_DOOR, squareGrid, squareHotelArrival, squarePath, squareScene, squareArrival, TOWN } from '@pixel-hotel/shared';
import { bakeParts, freeTemplate } from './squareBake.ts';
import { CastleKit } from './castleKit3d.ts';
import { buildCastleFront, castleBraziers, castleWallGaps, DRUM, WING, type CastleFrontAt } from './castleFront3d.ts';

const gateCol = TOWN.exits.find((e) => e.id === 'north')!.col;
const at: CastleFrontAt = { gateX: gateCol, doorX: SQUARE_HOTEL_DOOR.col + SQUARE_HOTEL_DOOR.w / 2, doorW: SQUARE_HOTEL_DOOR.w, wallH: 3 };

function build(a: CastleFrontAt): { tris: number; glowTris: number; box: THREE.Box3 } {
  const t = new THREE.Group();
  const k = new CastleKit();
  buildCastleFront(t, k, k, a);
  t.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(t);
  const stone = k.mesh('stone', true);
  box.expandByObject(stone);
  const b = bakeParts(t);
  freeTemplate(t);
  const tris = b.solid.reduce((n, p) => n + p.geo.getAttribute('position').count / 3, 0) + k.triangles;
  const glowTris = b.glow ? b.glow.getAttribute('position').count / 3 : 0;
  return { tris, glowTris, box };
}

describe('SQ4 castle front', () => {
  it('stays inside its triangle budget (the whole front, baked)', () => {
    const b = build(at);
    console.info('castle front tris', { solid: b.tris, glow: b.glowTris });
    // Measured 7 Dec: 1,126 solid + 140 glow. The slice's budget is +2.2k for the whole town (the old keep, hotel door, banners and
    // the Baker's house it replaced paid for most of it: squareTris.test.ts). SQ6 ALL SIDES (owner 7 Dec): the finished backs and sides
    // and the castle yard add about 780 (keep back 396, gatehouse back 120, wing back 104, yard 154, tower slits): 1,894 + 210 measured.
    // They bake into the OUTSKIRTS mesh (no shadow, no extra draw call).
    // 29 DEC (owner: the castle must reach the level of the new houses): the castle kit (castleKit3d.ts) brings real windows, arches, merlons and stepped
    // roofs: 4.3k. The square's own caps did not move (squareTris.test.ts): two yard halls behind the wall went, and keep and gate are
    // culled alone (the keep is not drawn at all while the castle is sunk).
    expect(b.tris + b.glowTris).toBeLessThan(4_500);
    expect(b.glowTris).toBeGreaterThan(20); // lit windows, braziers, the warm door, lanterns
  });

  it('stands where the data puts it: the gate at the north exit, the guest wing at the Grand Hotel door', () => {
    expect(gateCol).toBe(24);
    // SQ-Q2 (the plan's recommendation): the hotel door moved 5 cells west of the gate as the castle's guest wing.
    expect(gateCol - (SQUARE_HOTEL_DOOR.col + SQUARE_HOTEL_DOOR.w / 2)).toBe(5);
    const b = build(at);
    expect(b.box.min.x).toBeLessThan(at.doorX - WING.half + 0.1);
    expect(b.box.max.x).toBeGreaterThan(at.gateX + DRUM.off + DRUM.r - 0.2);
    // Nothing of it stands out in the square past the first row (the canopy and door leaves at most).
    expect(b.box.max.z).toBeLessThan(1.6);
    // Moved by data, it follows (nothing is rebuilt by hand).
    const moved = build({ ...at, gateX: at.gateX + 3, doorX: at.doorX - 2 });
    expect(moved.box.min.x).toBeCloseTo(b.box.min.x - 2, 1);
    expect(moved.box.max.x).toBeCloseTo(b.box.max.x + 3, 1);
  });

  it('the guest wing and the gate towers do not overlap; the wall merlons leave both out; braziers flank the gate', () => {
    expect(at.doorX + WING.half).toBeLessThanOrEqual(at.gateX - DRUM.off + DRUM.r + 0.05);
    const gaps = castleWallGaps(at);
    expect(gaps[0]![0]).toBeLessThan(at.gateX - DRUM.off);
    expect(gaps[1]![1]).toBeGreaterThan(at.doorX + WING.half);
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
