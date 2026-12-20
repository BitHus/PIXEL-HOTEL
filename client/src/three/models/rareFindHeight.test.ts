import { blocksWallHook, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { dropFlames } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { livePose } from '../room/rareFindLife3d.ts';
import type { LiveRecipe } from './rareFinds.ts';

// Keep tall pieces above hook height. Check the actual geometry and live transforms.
it.each([
  ['kings_heart_jar', 2, 0],
  ['nightpearl_orrery', 2, 0],
  ['ancestor_shrine', 0, 3],
  ['golden_oak', 1, 0],
  ['moonveil_screen', 0, 0],
  ['diamond_prism', 1, 0],
] as const)('%s keeps its effects and fits the room throughout motion', (id, parts, fires) => {
  const t = getFurnitureType(id);
  const model = furnitureModel(id, t.w, t.d);
  try {
    expect(blocksWallHook(t)).toBe(true);
    expect(model.userData.fires).toHaveLength(fires);
    const rest = new THREE.Box3().setFromObject(model, true);
    expect(rest.min.y).toBeCloseTo(0, 4);
    expect(rest.max.y).toBeGreaterThanOrEqual(2.2);
    expect(rest.max.y).toBeLessThan(2.3);
    const moving = model.children.filter(c => c.userData.live);
    expect(moving).toHaveLength(parts);
    for (const o of moving) {
      const r: Partial<LiveRecipe> = o.userData;
      const base = o.position.y;
      const extremes = [0];
      if (r.spin) extremes.push(Math.PI / (2 * r.spin));
      for (const wave of [r.bob, r.sway]) if (wave) extremes.push(0.25 / wave[1], 0.75 / wave[1]);
      if (r.beat) extremes.push(0.07 / r.beat, 0.24 / r.beat);
      if (r.rise) {
        extremes.push(r.rise[1] - 1e-6);
        expect(livePose(r, 0.2, true).visible).toBe(false);
      }
      for (const time of extremes) {
        const p = livePose(r, time, false);
        o.position.y = base + p.dy;
        o.rotation.set(0, p.rotY, p.rotZ);
        o.scale.setScalar(p.scale);
        const box = new THREE.Box3().setFromObject(o, true);
        expect(box.max.y).toBeLessThan(2.3);
        expect(Math.max(-box.min.x, box.max.x)).toBeLessThanOrEqual(t.w / 64 + 0.001);
        expect(Math.max(-box.min.z, box.max.z)).toBeLessThanOrEqual(t.d / 64 + 0.001);
        if (r.bob && r.spin) expect(box.min.y).toBeGreaterThan(1.58); // pearl clears its cap
        if (r.beat || r.rise) {
          expect(box.min.y).toBeGreaterThan(0.64);
          expect(box.max.y).toBeLessThan(1.78); // straight section of the bell jar
          let radius = 0;
          const v = new THREE.Vector3();
          o.traverse(child => {
            if (!(child instanceof THREE.Mesh)) return;
            const pos = child.geometry.getAttribute('position');
            for (let i = 0; i < pos.count; i++) {
              v.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
              radius = Math.max(radius, Math.hypot(v.x, v.z));
            }
          });
          expect(radius).toBeLessThan(0.3 * Math.cos(Math.PI / 16));
        }
      }
    }
  } finally { dropFlames(model); }
});
