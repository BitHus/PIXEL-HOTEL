import { expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, WALL_WINDOW } from '@pixel-hotel/shared';
import { mergeStatic, staticMeshes } from '../mergeStatic.ts';
import { mat } from '../../kit.ts';
import { SHELL_DEPTH } from './shellKit.ts';
import { tavernWindow } from './tavernWindows.ts';

it('keeps every tavern sill inside the reserved window and batches it with the timber and glass', () => {
  const glass = new THREE.MeshStandardMaterial({ emissive: 0xffaa44 });
  for (const [i, shutter, petals] of [[2, 'crimson', 'butter'], [6, 'crimson', 'rose'], [10, 'crimson', null], [14, 'crimson', 'orange']] as const) {
    const group = new THREE.Group();
    tavernWindow(group, i, glass);
    const parts = staticMeshes(group);
    expect(parts.filter((m) => m.material === mat(shutter) && Math.abs(m.position.x) > 0.3)).toHaveLength(2);
    if (petals) expect(parts.filter((m) => m.material === mat(petals))).toHaveLength(2);
    const { min, max } = new THREE.Box3().setFromObject(group);
    expect(min.x).toBeGreaterThanOrEqual(WALL_WINDOW.from / BUILD_CELL - 0.5);
    expect(max.x).toBeLessThanOrEqual(WALL_WINDOW.to / BUILD_CELL - 0.5);
    expect(min.y).toBeGreaterThanOrEqual(WALL_WINDOW.z0 / BUILD_CELL - 1e-6);
    expect(max.y).toBeLessThanOrEqual(WALL_WINDOW.z1 / BUILD_CELL);
    expect(max.z).toBeLessThanOrEqual(SHELL_DEPTH);
    const triangles = parts.reduce((sum, { geometry: g }) => sum + (g.index ?? g.getAttribute('position')).count / 3, 0);
    expect(triangles).toBeLessThan(110);
    mergeStatic(group, { lite: true, lean: true, untiled: true });
    const drawn = staticMeshes(group).filter((m) => !m.userData.shadowProxy);
    expect(drawn).toHaveLength(2);
    expect(drawn.some((m) => m.material === glass)).toBe(true);
  }
});
