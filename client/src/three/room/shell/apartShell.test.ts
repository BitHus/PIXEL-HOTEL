import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { apartRoomsOf, apartWallCell, createRoom } from '@pixel-hotel/shared';
import { apartFloorLook, apartUnits, BEAM_Y, BREW_FLOOR, buildApartShell, KITCHEN_FLOOR, POST_H, RUNNER_FLOOR, VALANCE_LOW, vatAlcove, wallRuns } from './apartShell.ts';

const u1 = apartUnits(apartRoomsOf('square_shop', 1)!);

describe('KITCHEN APART step 2: the apart look', () => {
  it('reads the back rooms in cells', () => {
    expect(u1.wallRow).toBe(5);
    expect(u1.brew).toEqual({ x0: 0, z0: 0, x1: 5, z1: 5 });
    expect(u1.kitchen).toEqual({ x0: 10, z0: 0, x1: 18, z1: 5 });
    expect(u1.staff.z0).toBe(6);
    expect(u1.staff.z1).toBe(7);
  });

  it('gives each zone its own floor: cobble, pale tile, runner', () => {
    expect(apartFloorLook(u1, 1, 1)).toBe(BREW_FLOOR);
    expect(apartFloorLook(u1, 3, 5)).toBe(BREW_FLOOR); // the brewhouse gate
    expect(apartFloorLook(u1, 12, 2)).toBe(KITCHEN_FLOOR);
    expect(apartFloorLook(u1, 10, 5)).toBe(KITCHEN_FLOOR); // the pass
    expect(apartFloorLook(u1, 7, 6)).toBe(RUNNER_FLOOR);
    expect(apartFloorLook(u1, 7, 7)).toBeNull();
    expect(new Set([BREW_FLOOR, KITCHEN_FLOOR, RUNNER_FLOOR].map((l) => l.pattern)).size).toBe(3);
  });

  it('puts the vat alcove in the brewhouse east wall, clear of the player\'s wall items', () => {
    for (const lv of [1, 2, 3] as const) expect(vatAlcove(apartUnits(apartRoomsOf('square_shop', lv)!))).toBe(2);
    expect(vatAlcove(u1, [[2, 4]])).toBeNull();
    expect(vatAlcove(u1, [[3.5, 4]])).toBe(1);
  });

  it('builds the low wall, gates, pass and vat without new materials beyond the palette and the lit glass', () => {
    const room = createRoom(2, 'shop', 1, 1, 'square_shop');
    expect(room.backRooms).toBe('apart');
    const stat = new THREE.Group();
    const east = new THREE.Group();
    const glass = new THREE.MeshStandardMaterial();
    const shell = buildApartShell(apartUnits(apartRoomsOf('square_shop', 1)!), 2, { stat, east, glass, wallCell: (c, r) => apartWallCell(room, c, r) });
    expect(shell.pools.length).toBeGreaterThanOrEqual(4);
    expect(east.children.length).toBeGreaterThan(10);
    const mats = new Set<THREE.Material>();
    for (const g of [stat, east]) g.traverse((o) => { if (o instanceof THREE.Mesh) mats.add(o.material as THREE.Material); });
    for (const m of mats) expect(m === glass || (m as THREE.MeshStandardMaterial).emissive.getHex() === 0).toBe(true);
    // Nothing tall stands inside the hall below the staff strip, and no vat without an alcove.
    const box = new THREE.Box3().setFromObject(stat);
    expect(box.max.z).toBeLessThan(u1.staff.z1);
    const none = new THREE.Group();
    buildApartShell(u1, null, { stat: new THREE.Group(), east: none, glass, wallCell: () => false });
    expect(none.children.length).toBe(0);
  });

  it('owner 15 Dec: a subtle division, no wall and no gate pieces in the wall row', () => {
    const room = createRoom(2, 'shop', 1, 1, 'square_shop');
    const wallCell = (c: number, r: number): boolean => apartWallCell(room, c, r);
    // Level 1: brewhouse cells 0-2 (gate 3-4), kitchen cells 13-17 (pass 10-11, gate 12).
    expect(wallRuns(u1, wallCell)).toEqual([[0, 3], [13, 18]]);
    const stat = new THREE.Group();
    const glass = new THREE.MeshStandardMaterial();
    buildApartShell(u1, null, { stat, east: new THREE.Group(), glass, wallCell });
    stat.updateMatrixWorld(true);
    const r = u1.wallRow;
    const inPass = (x: number): boolean => x > u1.pass.x0 - 0.2 && x < u1.pass.x1 + 0.2;
    let posts = 0;
    stat.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const b = new THREE.Box3().setFromObject(o);
      const cz = (b.min.z + b.max.z) / 2;
      if (cz < r - 0.05 || cz > r + 1.05 || inPass((b.min.x + b.max.x) / 2)) return;
      // Between knee and head height nothing in the wall row is wider than a curtain fold (no wall, no rail, no gate leaf, no frame post).
      if (b.max.y > POST_H + 0.1 && b.min.y < VALANCE_LOW - 0.01) expect(b.max.x - b.min.x).toBeLessThan(0.25);
      // Nothing hangs into the gates' walking gap below the valance.
      for (const g of u1.gates) {
        const inGap = b.min.x > g.x0 + 0.2 && b.max.x < g.x1 - 0.2;
        if (inGap && b.max.y > 0.05) expect(b.min.y).toBeGreaterThanOrEqual(VALANCE_LOW - 1e-6);
      }
      if (b.max.y > 0.3 && b.max.y <= POST_H + 0.07 && b.max.x - b.min.x < 0.2) posts++;
    });
    expect(posts).toBeGreaterThanOrEqual(4);
    expect(BEAM_Y).toBeLessThan(2.3);
  });
});
