import { FURNITURE_TYPES } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { furnitureModel } from '../models.ts';
import { U } from '../kit.ts';
import { PEOPLE_MIN_RATIO, STEP_RATIO, contrastOver, floorTint, luminance, readsOffFloor } from './threeValues.ts';
import { lookFor } from './styleLooks.ts';

const TAVERN_FLOOR = floorTint(lookFor('floor', 'bare', 'shop').colors);

/** The main colour of a model: the opaque, unlit material with the most surface area (#rrggbb). */
function mainColour(g: THREE.Object3D): string | null {
  const area = new Map<string, number>();
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    if (!m.color || m.transparent || m.emissiveIntensity > 0.01 && m.emissive?.getHex() !== 0) return;
    const pos = o.geometry.attributes.position as THREE.BufferAttribute;
    const idx = o.geometry.index;
    const n = idx ? idx.count : pos.count;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    let sum = 0;
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(pos, idx ? idx.getX(i) : i);
      b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1);
      c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2);
      sum += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    const key = `#${m.color.getHexString()}`;
    area.set(key, (area.get(key) ?? 0) + sum);
  });
  let best: string | null = null;
  let bestA = 0;
  for (const [k, v] of area) if (v > bestA) [best, bestA] = [k, v];
  return best;
}

/** The floor-standing pieces R6 applies to: not wall items, not small things on a surface. */
const floorPieces = FURNITURE_TYPES.filter((t) => !t.wall && !t.onSurface);

/** Furniture whose main colour does not stand one ramp step over the tavern floor today (STYLE-GUIDE-FIVE section 8). Recolour = remove from this list. */
const KNOWN_FAIL = new Set<string>([
  'sofa', 'table', 'bookshelf', 'bed', 'counter', 'counter_ext', 'bar', 'display_case', 'coffin_table', 'mimic_chest', 'bar_stool', 'round_table', 'keg_rack', 'pantry', 'serving_hatch', 'farm_barrel', 'twin_lanterns', 'plank_bench', 'plank_table', 'lantern_post', 'barrel_table', 'weapon_rack', 'anvil', 'banner_stand', 'wine_rack', 'hunters_table', 'lord_chair', 'feast_table', 'bard_stool',
  // 1 Dec: the new stair set; the furniture-lift worker decides these (blue runner = the one cool accent on purpose).
  'stair_runner', 'step_block',
]);

describe('three-value contrast (R6)', () => {
  it('luminance and the ratio behave', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#ffffff')).toBeCloseTo(1, 5);
    expect(contrastOver(0.1, 0.1)).toBe(1);
    expect(STEP_RATIO * STEP_RATIO).toBeCloseTo(PEOPLE_MIN_RATIO, 1);
  });
  it('the tavern floor is darker than its wall and the cellar floor reads as the dark one', () => {
    expect(TAVERN_FLOOR).toBeLessThan(luminance('#b86f50'));
    expect(readsOffFloor(TAVERN_FLOOR, '#e4a672', 'people')).toBe(true);
    expect(readsOffFloor(TAVERN_FLOOR, '#3e2731', 'furniture')).toBe(false);
  });
  it('lists the furniture that fails (kept in KNOWN_FAIL; a new failure or a fixed piece fails this test)', () => {
    const fails: string[] = [];
    for (const t of floorPieces) {
      const c = mainColour(furnitureModel(t.id, t.w, t.d));
      if (c && !readsOffFloor(TAVERN_FLOOR, c, 'furniture')) fails.push(`${t.id}:${c}`);
    }
    const ids = fails.map((f) => f.split(':')[0]!);
    expect(ids.filter((i) => !KNOWN_FAIL.has(i))).toEqual([]);
    expect([...KNOWN_FAIL].filter((i) => !ids.includes(i))).toEqual([]);
    expect(U).toBe(32);
  });
});
