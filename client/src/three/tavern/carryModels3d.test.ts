// Carry models: every drink and dish builds within the CH8 prop budget, at a readable size (CH6), the family picks the vessel, an empty
// leftover hides only the contents, and the tray layout keeps three plates apart.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRINK_TYPES, FOOD_TYPES, TIER_DRINK_TYPES, type MaterialId } from '@pixel-hotel/shared';
import { DRINK_CHARMS } from '../fx/iconBakeList.ts';
import { buildDish } from './dishModels3d.ts';
import { carryFootprint, carryModel, drinkVessel, fillTray, setCarryEmpty, TRAY_DECK_HALF, trayLayout, trayScale, triangles, waiterTray } from './carryModels3d.ts';

const isDrink = (id: MaterialId): boolean => [...DRINK_TYPES, ...TIER_DRINK_TYPES].some((t) => t.id === id);
const ids = [...DRINK_TYPES, ...TIER_DRINK_TYPES, ...FOOD_TYPES].map((t) => t.id as MaterialId);

const size = (o: THREE.Object3D): THREE.Vector3 => {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
};

describe('carryModels3d', () => {
  it('builds every drink and dish under 500 triangles, readable size, contents marked', () => {
    for (const id of ids) {
      const g = carryModel(id);
      expect(triangles(g), id).toBeLessThanOrEqual(500);
      const s = size(g);
      expect(s.x, id).toBeGreaterThanOrEqual(0.2);
      expect(s.y, id).toBeLessThanOrEqual(0.32);
      let contents = 0;
      g.traverse((o) => {
        if (o.userData.contents || o.userData.glass) contents++; // a glass whose body IS the drink swaps to clear glass instead
      });
      expect(contents, id).toBeGreaterThan(0);
    }
  });

  it('picks the vessel by family', () => {
    expect(drinkVessel('root_ale' as MaterialId)).toBe('glass');
    expect(drinkVessel('root_ale_reserve' as MaterialId)).toBe('glass');
    expect(drinkVessel('moonmilk_porter' as MaterialId)).toBe('glass');
    expect(drinkVessel('carrot_cider' as MaterialId)).toBe('pint');
    expect(drinkVessel('nettle_wine' as MaterialId)).toBe('goblet');
    expect(drinkVessel('sweetmead_aged' as MaterialId)).toBe('goblet');
    expect(drinkVessel('glowcap_tonic' as MaterialId)).toBe('flask');
  });

  it('every dish has its own model (no shared shape in another colour), stands on the table and stays about a plate wide', () => {
    const seen = new Map<string, string>();
    for (const { id } of FOOD_TYPES) {
      const g = new THREE.Group();
      expect(buildDish(g, id), `${id} has no line in dishModels3d.ts`).toBe(true);
      g.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(g, true);
      expect(Math.abs(box.min.y), id).toBeLessThan(0.002);
      expect(box.max.x - box.min.x, id).toBeLessThanOrEqual(0.44);
      expect(box.max.z - box.min.z, id).toBeLessThanOrEqual(0.42);
      // shape and paint: every part's place, size and colour
      const look: string[] = [];
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const b = new THREE.Box3().setFromObject(m, true);
        look.push([...b.min.toArray(), ...b.max.toArray()].map((v) => v.toFixed(3)).join() + (m.material as THREE.MeshStandardMaterial).color.getHexString());
      });
      const key = look.join('|');
      expect(seen.get(key), id).toBeUndefined();
      seen.set(key, id);
    }
  });

  it('an empty leftover hides the contents and keeps the vessel', () => {
    const g = carryModel('potato_stew' as MaterialId);
    setCarryEmpty(g, true);
    const shown = g.children.filter((c) => c.visible);
    expect(shown.length).toBeGreaterThan(0);
    g.traverseVisible((c) => expect(c.userData.contents ?? false).toBe(false));
    setCarryEmpty(g, false);
    expect(g.children.every((c) => c.visible)).toBe(true);
  });

  it('SAME-MODEL RULE: every drink uses its bag icon charm, and the data icon agrees (bottle = flask, else mug)', () => {
    for (const d of DRINK_TYPES) {
      const charm = DRINK_CHARMS[d.id];
      expect(charm, d.id).toBeDefined();
      expect(drinkVessel(d.id as MaterialId), d.id).toBe(charm![0]);
      expect(d.icon.shape, d.id).toBe(charm![0] === 'flask' ? 'bottle' : 'mug');
    }
  });

  it('an empty glass keeps its shape: the drink body turns see-through glass', () => {
    const g = carryModel('root_ale' as MaterialId);
    const bodies: THREE.Mesh[] = [];
    g.traverse((o) => {
      if (o.userData.glass) bodies.push(o as THREE.Mesh);
    });
    expect(bodies.length).toBeGreaterThan(0);
    const full = bodies.map((m) => m.material);
    setCarryEmpty(g, true);
    expect(bodies.every((m, i) => m.visible && m.material !== full[i] && (m.material as THREE.Material).transparent)).toBe(true);
    setCarryEmpty(g, false);
    expect(bodies.every((m, i) => m.material === full[i])).toBe(true);
  });

  it('three dishes on the tray stay apart and on the tray', () => {
    const spots = trayLayout(3);
    const r = 0.2 * trayScale('pumpkin_pie' as MaterialId);
    for (let i = 0; i < 3; i++)
      for (let j = i + 1; j < 3; j++) expect(Math.hypot(spots[i]!.x - spots[j]!.x, spots[i]!.z - spots[j]!.z)).toBeGreaterThanOrEqual(2 * r - 0.02);
    for (const s of spots) expect(Math.abs(s.x) + r).toBeLessThanOrEqual(0.4);
    const tray = waiterTray();
    // The tray itself (TAVPERF: measured before it carries the merged load of its items).
    expect(triangles(tray)).toBeLessThanOrEqual(800);
    const g = new THREE.Group();
    g.add(tray);
    fillTray(g, ['root_ale', 'potato_stew', 'glowcap_tonic'] as MaterialId[]);
    expect(g.children).toHaveLength(4);
    fillTray(g, ['root_ale'] as MaterialId[]);
    expect(g.children).toHaveLength(2);
    // TAVPERF: the items are drawn by ONE merged load under the tray (the copies hide), refilled, never stacked.
    expect(tray.children.filter((c) => c.name === 'tray-load')).toHaveLength(1);
    expect(g.children.slice(1).every((c) => !c.visible)).toBe(true);
  });
  it('the 1 to 3 layouts and scales are unchanged (D22 big tray only adds 4 and 5)', () => {
    expect(trayLayout(1)).toEqual([{ x: 0, z: 0 }]);
    expect(trayLayout(2)).toEqual([{ x: -0.18, z: 0 }, { x: 0.18, z: 0 }]);
    expect(trayLayout(3)).toEqual([{ x: -0.21, z: -0.09 }, { x: 0.21, z: -0.09 }, { x: 0, z: 0.13 }]);
    for (const n of [1, 2, 3]) {
      expect(trayScale('root_ale' as MaterialId, n)).toBe(1);
      expect(trayScale('pumpkin_pie' as MaterialId, n)).toBe(0.8);
    }
  });

  it('D22 BIG TRAY: four and five items (plates, bowls, mugs, a flask) sit apart and inside the rim', () => {
    const mixes: MaterialId[][] = [
      ['pumpkin_pie', 'potato_stew', 'grilled_perch', 'roasted_turnip', 'cap_skewers'],
      ['root_ale', 'carrot_cider', 'nettle_wine', 'glowcap_tonic', 'moonmilk_porter'],
      ['root_ale', 'pumpkin_pie', 'carrot_cider', 'potato_stew', 'glowcap_tonic'],
    ] as MaterialId[][];
    for (const n of [4, 5]) {
      expect(trayLayout(n)).toHaveLength(n);
      for (const mix of mixes) {
        const items = mix.slice(0, n);
        const g = new THREE.Group();
        g.add(waiterTray());
        fillTray(g, items);
        const placed = g.children.slice(1);
        expect(placed).toHaveLength(n);
        const disc = placed.map((m, i) => {
          const f = carryFootprint(items[i]!);
          return { x: m.position.x + f.cx * m.scale.x, z: m.position.z + f.cz * m.scale.x, r: f.r * m.scale.x, s: m.scale.x, item: items[i]! };
        });
        for (const d of disc) {
          // Readable: a mug keeps at least 80% of its size, a plate at least half its full size.
          expect(d.s, `${n} ${d.item}`).toBeGreaterThanOrEqual(isDrink(d.item) ? 0.8 : 0.5);
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2;
            const px = d.x + Math.cos(a) * d.r;
            const pz = d.z + Math.sin(a) * d.r;
            expect((px / TRAY_DECK_HALF.x) ** 2 + (pz / TRAY_DECK_HALF.z) ** 2, `${n} ${d.item} rim`).toBeLessThanOrEqual(1.0001);
          }
        }
        for (let i = 0; i < n; i++)
          for (let j = i + 1; j < n; j++)
            expect(Math.hypot(disc[i]!.x - disc[j]!.x, disc[i]!.z - disc[j]!.z), `${n} ${i}-${j}`).toBeGreaterThanOrEqual(disc[i]!.r + disc[j]!.r - 0.001);
        expect(g.children[0]!.children.filter((c) => c.name === 'tray-load')).toHaveLength(1);
      }
    }
    // Never more than the big tray: a sixth item is not drawn.
    const g = new THREE.Group();
    g.add(waiterTray());
    fillTray(g, Array(6).fill('root_ale') as MaterialId[]);
    expect(g.children).toHaveLength(6);
  });
});
