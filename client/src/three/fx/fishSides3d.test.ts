import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CATCH_TYPES } from '@pixel-hotel/shared';
import { buildFish3d } from '../game/catchShow3d.ts';
import { FISH_SKINS } from './fishCharms3d.ts';

const FISH = CATCH_TYPES.filter((c) => c.kind === 'fish');

/** The light a flank gets (colour x sun + sky), summed over all triangles that look to that side. */
function flank(id: string, side: 1 | -1): THREE.Vector3 {
  const g = buildFish3d(id, []);
  const sun = new THREE.Vector3(0.45, 0.75, 0.48).normalize();
  const out = new THREE.Vector3();
  let all = 0;
  g.traverse((o) => {
    const geo = (o as THREE.Mesh).geometry;
    if (!geo) return;
    const [p, n, c] = [geo.getAttribute('position'), geo.getAttribute('normal'), geo.getAttribute('color')];
    const [a, b, d, m] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < p.count; i += 3) {
      const area = b.fromBufferAttribute(p, i + 1).sub(a.fromBufferAttribute(p, i)).cross(d.fromBufferAttribute(p, i + 2).sub(a)).z * side;
      if (area <= 0) continue; // seen from this side only
      all += area;
      const light = 0.4 + 0.6 * Math.max(0, m.fromBufferAttribute(n, i).dot(sun));
      out.addScaledVector(a.fromBufferAttribute(c, i), light * area);
    }
    geo.dispose();
  });
  return out.divideScalar(all);
}

describe('fish: both sides alike', () => {
  it('every fish has its natural skin', () => {
    for (const f of FISH) expect(FISH_SKINS[f.id], f.id).toBeDefined();
  });
  it('in light from one side the two flanks stay close in brightness and equal in hue', () => {
    for (const f of FISH) {
      const [l, r] = [flank(f.id, 1), flank(f.id, -1)];
      const k = r.length() / l.length();
      expect(k, `${f.id} right against left`).toBeGreaterThan(0.72);
      expect(l.clone().normalize().dot(r.clone().normalize()), f.id).toBeGreaterThan(0.995);
    }
  });
});
