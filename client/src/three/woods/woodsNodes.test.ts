import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { WOODS_NODES } from '@pixel-hotel/shared';
import * as kit from '../kit.ts';
import { woodsDress } from './woodsSeason.ts';
import { createWoodsNodes } from './woodsNodes.ts';

it.each([true, false])('shows the stump at impact and respects reduced motion (%s)', reduced => {
  const motion = vi.spyOn(kit, 'reducedMotion').mockReturnValue(reduced);
  const group = new THREE.Group();
  try {
    const nodes = createWoodsNodes({
      group, dress: woodsDress(0), centre: { x: 0, z: 0, r: 100 }, dark: () => 0,
      uniforms: { uT: { value: 0 }, uMe: { value: new THREE.Vector3() }, uToCam: { value: new THREE.Vector3() } },
    });
    const i = WOODS_NODES.findIndex(n => n.kind === 'tree');
    const tree = WOODS_NODES[i]!;
    const size = (prefix: string) => {
      const m = new THREE.Matrix4();
      for (const mesh of group.children[0]!.children) {
        if (!mesh.name.startsWith(prefix) || !(mesh instanceof THREE.InstancedMesh)) continue;
        for (let j = 0; j < mesh.count; j++) {
          mesh.getMatrixAt(j, m);
          if (Math.abs(m.elements[12] - tree.x / 32) < 0.001 && Math.abs(m.elements[14] - tree.y / 32) < 0.001) return m.getMaxScaleOnAxis();
        }
      }
      throw Error(prefix);
    };
    nodes.hit(i, false, { x: 0, y: 0 }, 0.5);
    expect(group.getObjectByName('woods-chips')!.visible).toBe(!reduced);
    nodes.hit(i, true, { x: 0, y: 0 });
    expect(nodes.ready(i)).toBe(false);
    expect(size('woods-stump')).toBeGreaterThan(0.1);
    expect(size(tree.hollow ? 'woods-hollow' : 'woods-tree') > 0.1).toBe(!reduced);
    expect(group.getObjectByName('woods-chips')!.visible).toBe(!reduced);
    nodes.dispose();
  } finally {
    motion.mockRestore();
  }
});
