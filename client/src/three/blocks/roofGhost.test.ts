import { Group, Mesh, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Ghost3d } from './ghost3d.ts';

it('previews the 0.04 eave and full-height ridge through all four quarter turns', () => {
  const ghost = new Ghost3d(new Group());
  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
  for (const [facing, [dx, dz]] of directions.entries()) {
    ghost.show({ kind: 'roof', facing, x: 0, y: 0.5, z: 0, mode: 'place', color: '#ffffff', near: true });
    ghost.group.updateMatrixWorld();
    const meshes: Mesh[] = [];
    ghost.group.traverseVisible(o => { if (o instanceof Mesh) meshes.push(o); });
    expect(meshes).toHaveLength(1);
    const mesh = meshes[0]!;
    const vertices = mesh.geometry.getAttribute('position');
    let high = 0;
    let low = 0;
    for (let i = 0; i < vertices.count; i++) {
      const p = new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      if (p.x * dx + p.z * dz > 0) high = Math.max(high, p.y);
      else low = Math.max(low, p.y);
    }
    expect(high).toBeCloseTo(1);
    expect(low).toBeCloseTo(0.04);
  }
});
