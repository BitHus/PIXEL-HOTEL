import { describe, expect, it } from 'vitest';
import { flameGeometry, flameMesh } from './flame3d.ts';

describe('chunky flame', () => {
  it('one cached geometry per size, cheap, with the shader attributes', () => {
    const g = flameGeometry(0.1);
    expect(flameGeometry(0.1)).toBe(g);
    const tris = g.attributes.position!.count / 3;
    expect(tris).toBeLessThanOrEqual(300);
    for (const a of ['color', 'aSway', 'aPh', 'aEmber', 'aHalo']) expect(g.attributes[a], a).toBeDefined();
    expect(g.attributes.color!.itemSize).toBe(4);
  });
  it('a candle is one slim tongue of at most 50 triangles', () => {
    expect(flameGeometry(0.03, 'candle').attributes.position!.count / 3).toBeLessThanOrEqual(50);
  });
  it('a statue\'s breath starts at the mouth, stays light and has no glow disc (it would tint the grey stone)', () => {
    const g = flameGeometry(0.34, 'breath');
    expect(g.attributes.position!.count / 3).toBeLessThanOrEqual(350);
    expect(Math.max(...g.attributes.aHalo!.array)).toBe(0);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeGreaterThanOrEqual(-0.001);
  });
  it('a flame mesh is never merged and shares one material', () => {
    const a = flameMesh(0.1);
    const b = flameMesh(0.2);
    expect(a.userData.dynamic).toBe(true);
    expect(a.material).toBe(b.material);
    expect(a.castShadow).toBe(false);
  });
});
