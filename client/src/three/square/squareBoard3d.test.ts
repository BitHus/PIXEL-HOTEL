// JOB 9 THE TODAY BOARD's placement, MARKET M1 the posting barrel: in a real plaza lamp's cell (its own blocked cell, so no new nav piece),
// the cell in front walkable and reachable from the arrival, the model inside that cell, taller than a doll, round, and cheap (baked).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, onPlaza, squareArrival, squareGrid, squarePath, squareScene } from '@pixel-hotel/shared';
import { bakeTodayBoard, TODAY_BOARD_LAMP, todayBoardFront, todayBoardHit } from './squareBoard3d.ts';

function tris(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (g) n += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  });
  return n;
}

describe('square today board: placement', () => {
  const scene = squareScene();
  it('hangs on a plaza lamp of the square data (the lamp cell is already blocked)', () => {
    const lamp = scene.items.find((i) => i.typeId === 'square_lamp' && Math.floor(i.x / BUILD_CELL) === TODAY_BOARD_LAMP.col && Math.round(i.y / BUILD_CELL) - 1 === TODAY_BOARD_LAMP.row);
    expect(lamp).toBeDefined();
    expect(onPlaza(TODAY_BOARD_LAMP.col, TODAY_BOARD_LAMP.row)).toBe(true);
    const grid = squareGrid(scene);
    expect(grid.blocked[TODAY_BOARD_LAMP.row * grid.cols + TODAY_BOARD_LAMP.col]).toBeTruthy();
  });
  it('the reading spot in front is free and reachable from the arch arrival', () => {
    const f = todayBoardFront();
    const grid = squareGrid(scene);
    expect(grid.blocked[Math.floor(f.y / BUILD_CELL) * grid.cols + Math.floor(f.x / BUILD_CELL)]).toBeFalsy();
    expect(squarePath(scene, squareArrival(), f, grid)).not.toBeNull();
  });
  it('the barrel stays in the lamp cell, stands taller than a doll (1.36) and lower than a stall roof, is as wide one way as the other, and costs under 300 triangles (snow cap too)', () => {
    for (const snowy of [false, true]) {
      const g = new THREE.Group();
      bakeTodayBoard(g, snowy);
      const b = new THREE.Box3().setFromObject(g);
      expect(b.min.x).toBeGreaterThanOrEqual(TODAY_BOARD_LAMP.col);
      expect(b.max.x).toBeLessThanOrEqual(TODAY_BOARD_LAMP.col + 1);
      expect(b.min.z).toBeGreaterThanOrEqual(TODAY_BOARD_LAMP.row);
      expect(b.max.z).toBeLessThanOrEqual(TODAY_BOARD_LAMP.row + 1);
      expect(b.max.y).toBeGreaterThan(2.2);
      expect(b.max.y).toBeLessThan(2.75);
      expect(Math.abs(b.max.x - b.min.x - (b.max.z - b.min.z))).toBeLessThan(0.12);
      expect(tris(g)).toBeLessThan(300);
    }
  });
  it('a ray at the board picks it; a ray beside it does not', () => {
    const root = new THREE.Group();
    const hit = todayBoardHit(root);
    const at = (x: number): THREE.Raycaster => new THREE.Raycaster(new THREE.Vector3(x, 0.8, TODAY_BOARD_LAMP.row + 5), new THREE.Vector3(0, 0, -1));
    expect(hit.pick(at(TODAY_BOARD_LAMP.col + 0.5))).toBe(true);
    expect(hit.pick(at(TODAY_BOARD_LAMP.col + 2))).toBe(false);
    hit.dispose();
    expect(root.children.length).toBe(0);
  });
});
