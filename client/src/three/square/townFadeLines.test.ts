// 2 JAN: one round over a house's triangles for all sightlines gives the same answer as a round per line did.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { FADE_HOLD_GROW, OCCLUDE_AVATAR_Y } from '../core/occlusion.ts';
import { ISO_PITCH } from '../core/isoCamera.ts';
import { FADE_HEAD_Y, hitsHouse } from './townFade3d.ts';

it('hitsHouse answers as a ray against every triangle does, from every side, with and without the hold margin', () => {
  let s = 7;
  const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  let hits = 0;
  for (let n = 0; n < 3000; n++) {
    const cell = (): number => rnd() * 6 - 3;
    const pos = Array.from({ length: 4 }, () => { const [x, z] = [cell(), cell()]; return Array.from({ length: 3 }, () => [x + rnd(), rnd() * 5, z + rnd()]); }).flat(2);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
    const turn = rnd() * Math.PI * 2;
    const [at, g] = [{ x: cell(), z: cell() }, { x: Math.sin(turn), z: Math.cos(turn) }];
    const p = mesh.geometry.getAttribute('position');
    const plain = (offsets: number[]): boolean => offsets.some((o) => [OCCLUDE_AVATAR_Y, FADE_HEAD_Y].some((y) => {
      const ray = new THREE.Ray(new THREE.Vector3(at.x + o * g.z, y, at.z - o * g.x), new THREE.Vector3(g.x, Math.tan(ISO_PITCH), g.z).normalize());
      const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      for (let i = 3; i < 12; i += 3) if (ray.intersectTriangle(a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2), false, new THREE.Vector3())) return true;
      return false;
    }));
    const house = { mesh, range: { start: 3, count: 9 } };
    const mid = plain([0]);
    hits += Number(mid);
    expect(hitsHouse(house, at, g, false)).toBe(mid);
    expect(hitsHouse(house, at, g, true)).toBe(plain([0, FADE_HOLD_GROW, -FADE_HOLD_GROW]));
  }
  expect(hits).toBeGreaterThan(50);
});
