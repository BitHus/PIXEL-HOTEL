import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { apartRoomsOf, createRoom } from '@pixel-hotel/shared';
import { apartFloorLook, apartUnits, BREW_FLOOR, buildApartShell, KITCHEN_FLOOR, RUNNER_FLOOR, vatAlcove } from './apartShell.ts';

const u1 = apartUnits(apartRoomsOf('square_shop', 1)!);

describe('KITCHEN APART step 2: the apart look', () => {
  it('reads the back rooms in cells', () => {
    expect(u1.thresholdRow).toBe(5);
    expect(u1.brew).toEqual({ x0: 0, z0: 0, x1: 5, z1: 5 });
    expect(u1.kitchen).toEqual({ x0: 10, z0: 0, x1: 18, z1: 5 });
    expect(u1.staff.z0).toBe(6);
    expect(u1.staff.z1).toBe(7);
  });

  it('gives each zone its own floor: cobble, pale tile, runner', () => {
    expect(apartFloorLook(u1, 1, 1)).toBe(BREW_FLOOR);
    expect(apartFloorLook(u1, 3, 5)).toBe(BREW_FLOOR); // the open brewhouse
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

  it('keeps both thresholds flat outside the serving hatch at every expansion', () => {
    for (const level of [1, 2, 3] as const) {
      const u = apartUnits(apartRoomsOf('square_shop', level)!);
      const stat = new THREE.Group();
      buildApartShell(u, null, { stat, east: new THREE.Group(), glass: new THREE.MeshStandardMaterial() });
      for (const [q, look] of [[u.brew, BREW_FLOOR], [u.kitchen, KITCHEN_FLOOR]] as const) {
        for (let c = q.x0; c < q.x1; c++) {
          expect(apartFloorLook(u, c, u.thresholdRow)).toBe(look);
          if (c >= u.pass.x0 && c < u.pass.x1) continue;
          const path = new THREE.Box3(new THREE.Vector3(c + 0.2, 0.03, u.thresholdRow), new THREE.Vector3(c + 0.8, 2.5, u.staff.z0));
          for (const part of stat.children) expect(new THREE.Box3().setFromObject(part).intersectsBox(path)).toBe(false);
        }
      }
    }
  });

  it('builds the pass and vat without new materials beyond the palette and the lit glass', () => {
    const room = createRoom(2, 'shop', 1, 1, 'square_shop');
    expect(room.backRooms).toBe('apart');
    const stat = new THREE.Group();
    const east = new THREE.Group();
    const glass = new THREE.MeshStandardMaterial();
    const shell = buildApartShell(apartUnits(apartRoomsOf('square_shop', 1)!), 2, { stat, east, glass });
    expect(shell.pools.length).toBeGreaterThanOrEqual(4);
    expect(east.children.length).toBeGreaterThan(10);
    const mats = new Set<THREE.Material>();
    for (const g of [stat, east]) g.traverse((o) => { if (o instanceof THREE.Mesh) mats.add(o.material as THREE.Material); });
    for (const m of mats) expect(m === glass || (m as THREE.MeshStandardMaterial).emissive.getHex() === 0).toBe(true);
    // Nothing tall stands inside the hall below the staff strip, and no vat without an alcove.
    const box = new THREE.Box3().setFromObject(stat);
    expect(box.max.z).toBeLessThan(u1.staff.z1);
    const none = new THREE.Group();
    buildApartShell(u1, null, { stat: new THREE.Group(), east: none, glass });
    expect(none.children.length).toBe(0);
  });
});
