import { describe, expect, it } from 'vitest';
import { Mesh, Raycaster, Vector3 } from 'three';
import { createFrogModel } from './frogModel3d.ts';

describe('the lamplighter on the barrel', () => {
  it('keeps both pupils in front of the whites, then closes dark lids', () => {
    const frog = createFrogModel();
    try {
      const eyes = frog.lift.children[1] as Mesh;
      const pupils = frog.lift.children[2] as Mesh;
      const open = eyes.material;
      for (const look of [-1, 0, 1]) {
        frog.face(0, look, 0.75, false);
        frog.root.updateMatrixWorld(true);
        for (const side of [-1, 1]) {
          const at = pupils.position.clone();
          at.x += side * 0.1;
          at.z = 1;
          const ray = new Raycaster(at, new Vector3(0, 0, -1));
          const hits = ray.intersectObjects([eyes, pupils]);
          expect(hits[0]?.object === pupils).toBe(true);
          expect(hits.some(hit => hit.object === eyes)).toBe(true);
        }
      }
      frog.face(0, 0, 0, true);
      expect(eyes.material).not.toBe(open);
      expect(pupils.visible).toBe(false);
      frog.face(0, 0, 0, false);
      expect(eyes.material).toBe(open);
      expect(pupils.visible).toBe(true);
    } finally {
      frog.dispose();
    }
  });
});
