// TAVERN SLICE 5 (18 Dec, docs/PLAN-TAVERN-LOOK-10DEC.md A5, T3, K5, section 7): the K5 hanging row varies by room seed but always reads
// as a kitchen, the Low tier really drops the hung row and the herbs, and the suite door's lantern hangs beside the door on its own wall,
// never in the doorway and never deeper than the shell depth. Headless (geometry only).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createRoom, innDoorSpots, kitchenRoomRect, roomAnnex } from '@pixel-hotel/shared';
import { garlandCells } from '../../tavern/winterGarland3d.ts';
import { shellPlan } from '../../world.ts';
import { suiteLanterns, suiteLanternSpot } from '../doors3d.ts';
import { buildKitchenShell, hungRowKinds, kitchenLayout } from './kitchenShell.ts';
import { SHELL_DEPTH } from './shellKit.ts';

const U = 32;

describe('K5 hanging row by room seed', () => {
  it('three pieces, a ham in every row, never the same kind twice in a row, the same seed gives the same row', () => {
    const rows = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const row = hungRowKinds(seed);
      expect(row).toHaveLength(3);
      expect(row).toContain('ham');
      expect(row[0]).not.toBe(row[1]);
      expect(row[1]).not.toBe(row[2]);
      expect(hungRowKinds(seed)).toEqual(row);
      rows.add(row.join());
    }
    expect(rows.size).toBeGreaterThanOrEqual(6);
  });

  it('the Low tier builds fewer kitchen parts (no hung row, no herbs)', () => {
    const room = createRoom(1, 'shop', 1, 1, 'long');
    const r = roomAnnex(room)!;
    const a = { x0: r.x / U, z0: r.y / U, x1: (r.x + r.w) / U, z1: (r.y + r.h) / U };
    const count = (low: boolean): number => {
      const parts = { north: new THREE.Group(), west: new THREE.Group(), east: new THREE.Group(), stat: new THREE.Group(), glass: new THREE.MeshStandardMaterial(), seed: 3, low };
      buildKitchenShell(a, kitchenLayout(a, []), parts);
      let n = 0;
      parts.west.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; });
      return n;
    };
    expect(count(true)).toBeLessThan(count(false));
  });
});

describe('A5 / T3 the suite door lantern', () => {
  it('hangs beside the suite door (outside the doorway), within the shell depth, in the door wall group', () => {
    const rooms = [createRoom(1, 'shop', 1, 1, 'square_shop'), createRoom(2, 'hotel', 1, 1, 'square')];
    for (const room of rooms) {
      const suite = innDoorSpots(room).find((d) => d.id.includes('suite'));
      if (!suite) continue;
      const at = suiteLanternSpot(suite);
      const sx = suite.spot.x / U, sz = suite.spot.y / U, sw = suite.spot.w / U, sh = suite.spot.h / U;
      if (suite.side === 'west') expect(at.z).toBeGreaterThan(sz + sh);
      else expect(at.x).toBeGreaterThan(sx + sw);
      const groups = new Map<string, THREE.Group>();
      const wall = (nx: number, nz: number): THREE.Group => {
        const k = `${nx},${nz}`;
        if (!groups.has(k)) groups.set(k, new THREE.Group());
        return groups.get(k)!;
      };
      const pools = suiteLanterns(room, wall, new THREE.MeshStandardMaterial());
      expect(pools).toHaveLength(1);
      const g = groups.get(`${-at.nx},${-at.nz}`)!;
      g.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(g, true);
      // Into the room: at most the shell depth past the wall line; above the walk (y 1.55 up).
      if (at.nx === 1) expect(b.max.x - at.x).toBeLessThanOrEqual(SHELL_DEPTH + 0.01);
      else expect(b.max.z - at.z).toBeLessThanOrEqual(SHELL_DEPTH + 0.01);
      expect(b.min.y).toBeGreaterThanOrEqual(1.55);
    }
  });
});

describe('Midwinter check: the garland never runs through the kitchen hearth hood', () => {
  it('no swag cell over the cooking hearth columns, every tavern shape and level', () => {
    let seen = 0;
    for (const shape of ['square_shop', 'long', 'l_shape', 'plus', 'wide_hall'])
      for (const level of [1, 2, 3] as const) {
        const room = createRoom(1, 'shop', level, 1, shape);
        const k = kitchenRoomRect(room);
        const hearth = shellPlan(room).kitchen?.hearth ?? [];
        if (!k || !hearth.length) continue;
        seen++;
        const z0 = k.y / U;
        const cells = garlandCells(room);
        for (const c of hearth) expect(cells.some((g) => g.r === z0 && g.c === c), `${shape} L${level} col ${c}`).toBe(false);
        // The rest of the kitchen's back wall still carries its swag.
        expect(cells.some((g) => g.r === z0)).toBe(true);
      }
    expect(seen).toBeGreaterThan(0);
  });
});
