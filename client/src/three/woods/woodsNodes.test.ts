import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { WOODS_NODES } from '@pixel-hotel/shared';
import * as kit from '../kit.ts';
import { woodsDress } from './woodsSeason.ts';
import { createWoodsNodes } from './woodsNodes.ts';
import { buildParkWorld, woodsView3d } from './woodsScene.ts';

it.each([4, 1])('fades a choppable tree only on the camera side at distance %s', distance => {
  const world = buildParkWorld(woodsDress(0));
  const view = woodsView3d()!;
  const originalCount = view.fades.size;
  const nodes = createWoodsNodes(view);
  try {
    const tree = view.group.getObjectByName('woods-tree-round') as THREE.InstancedMesh;
    const matrix = new THREE.Matrix4();
    tree.getMatrixAt(0, matrix);
    const alpha = tree.geometry.getAttribute('aTreeOpacity');
    const camera = new THREE.OrthographicCamera();
    nodes.update(16);
    const me = view.uniforms.uMe.value.setFromMatrixPosition(matrix).add(new THREE.Vector3(-distance, 0.62, 0));
    const turn = (x: number) => {
      camera.position.copy(me).add(new THREE.Vector3(x, 2, 0));
      camera.lookAt(me);
      world.cull!(camera);
      return alpha.getX(0);
    };
    expect(turn(-5)).toBe(1);
    expect(turn(5)).toBeLessThan(1);
    expect(turn(-5)).toBe(1);
  } finally {
    nodes.dispose();
    world.group.dispatchEvent({ type: 'removed' });
  }
  expect(view.fades.size).toBe(originalCount);
});

it.each([true, false])('shows the stump at impact and respects reduced motion (%s)', reduced => {
  const motion = vi.spyOn(kit, 'reducedMotion').mockReturnValue(reduced);
  const group = new THREE.Group();
  try {
    const nodes = createWoodsNodes({
      group, fades: new Set(), dress: woodsDress(0), centre: { x: 0, z: 0, r: 100 }, dark: () => 0,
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
