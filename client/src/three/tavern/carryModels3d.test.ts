// Carry models: every drink and dish builds within the CH8 prop budget, at a readable size (CH6), the family picks the vessel, an empty
// leftover hides only the contents, and the tray layout keeps three plates apart.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRINK_TYPES, FOOD_TYPES, TIER_DRINK_TYPES, type MaterialId } from '@pixel-hotel/shared';
import { DRINK_CHARMS } from '../fx/iconBakeList.ts';
import { carryModel, dishShape, drinkVessel, fillTray, setCarryEmpty, trayLayout, trayScale, triangles, waiterTray } from './carryModels3d.ts';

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

  it('picks the vessel by family and the dish shape by kind', () => {
    expect(drinkVessel('root_ale' as MaterialId)).toBe('glass');
    expect(drinkVessel('root_ale_reserve' as MaterialId)).toBe('glass');
    expect(drinkVessel('moonmilk_porter' as MaterialId)).toBe('glass');
    expect(drinkVessel('carrot_cider' as MaterialId)).toBe('pint');
    expect(drinkVessel('nettle_wine' as MaterialId)).toBe('goblet');
    expect(drinkVessel('sweetmead_aged' as MaterialId)).toBe('goblet');
    expect(drinkVessel('glowcap_tonic' as MaterialId)).toBe('flask');
    expect(dishShape('potato_stew' as MaterialId)).toBe('bowl');
    expect(dishShape('pumpkin_pie' as MaterialId)).toBe('pie');
    expect(dishShape('cap_skewers' as MaterialId)).toBe('skewer');
    expect(dishShape('grilled_perch' as MaterialId)).toBe('fish');
    expect(dishShape('roasted_turnip' as MaterialId)).toBe('roast');
  });

  it('an empty leftover hides the contents and keeps the vessel', () => {
    const g = carryModel('potato_stew' as MaterialId);
    setCarryEmpty(g, true);
    const shown = g.children.filter((c) => c.visible);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((c) => !c.userData.contents)).toBe(true);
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
});
