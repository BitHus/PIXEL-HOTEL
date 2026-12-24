import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { inTheWay, markProps, propSink, setPropFade } from './propFade3d.ts';

describe('props in the way of a fight sink', () => {
  const g = { x: 0, z: 1 };
  it('only on the camera side, close by and in line', () => {
    expect(inTheWay(0, 1, g)).toBe(1);
    expect(inTheWay(0, -1, g)).toBe(0);
    expect(inTheWay(0, 3, g)).toBe(0);
    expect(inTheWay(1.2, 1, g)).toBe(0);
  });
  it('off = nothing moves', () => {
    setPropFade(1, { x: 0, z: 0 }, null, g);
    expect(propSink(0, 1)).toBe(1);
    setPropFade(0, { x: 0, z: 0 }, null, g);
    expect(propSink(0, 1)).toBe(0);
  });
  it('every corner of a merged batch knows its own prop and height; a burning one stays', () => {
    const geo = new THREE.BoxGeometry(0.8, 1, 0.8).toNonIndexed().translate(0.5, 0.5, 0.5);
    markProps(geo, [{ x: 0.5, z: 0.5, stay: false }, { x: 1.5, z: 0.5, stay: false }]);
    const a = geo.getAttribute('aPf');
    for (let i = 0; i < a.count; i++) expect([a.getX(i), a.getY(i), a.getZ(i)]).toEqual([0.5, 0.5, 1]);
    markProps(geo, [{ x: 0.5, z: 0.5, stay: true }]);
    expect(geo.getAttribute('aPf').getZ(0)).toBe(0);
  });
});
