import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { seePoints, seeStep, setLakeSee } from './lakeSee3d.ts';

describe('the picture to keep free', () => {
  it('fades softly, at once with reduced motion', () => {
    expect(seeStep(0, true, 130, false)).toBeCloseTo(0.5);
    expect(seeStep(0.9, true, 130, false)).toBe(1);
    expect(seeStep(0.1, false, 130, false)).toBe(0);
    expect(seeStep(0, true, 1, true)).toBe(1);
  });

  it('the points run from the angler over the rod tip to the bobber; none without a picture', () => {
    setLakeSee({ at: new THREE.Vector3(0, 0, 0), bobber: new THREE.Vector3(4, -0.1, 0) });
    const pts = seePoints();
    expect(Math.max(...pts.map((p) => p.y))).toBeGreaterThan(1.6);
    expect(pts[pts.length - 1]!.x).toBeCloseTo(4);
    setLakeSee(null);
    expect(seePoints()).toEqual([]);
  });
});
