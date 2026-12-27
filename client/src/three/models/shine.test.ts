// The shared shine and the shared skull (27 Dec): one material for all, closed counts, the skull stands on its chin.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FINISH_MATS, finishMaterialLean } from './finish.ts';
import { pearlBall, shiny } from './shine.ts';
import { SHINE, SHINE_GLSL } from './shineGlsl.ts';
import { skullGeo } from './skull.ts';

describe('shine', () => {
  it('stays in the one furniture material, so polished parts add no draw call', () => {
    const g = new THREE.Group();
    pearlBall(g, 0.1);
    g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0)));
    shiny(g.children[1]!, 'gem', '#35b8ee');
    for (const m of g.children as THREE.Mesh[]) {
      expect(m.material).toBe(finishMaterialLean());
      for (const a of ['color', 'aFin', 'aEdge']) expect(m.geometry.attributes[a], a).toBeDefined();
    }
  });
  it('numbers the polished materials after the pattern layers, as the shader reads them', () => {
    expect(FINISH_MATS).toMatchObject(SHINE);
    expect(Math.min(...Object.values(SHINE))).toBe(8);
    expect(SHINE_GLSL).toContain(`kind == ${SHINE.pearl}.0`);
    expect(SHINE_GLSL).toContain(`kind == ${SHINE.gem}.0`);
  });
});

describe('the one skull', () => {
  it.each([['big', 470], ['small', 260], ['far', 170]] as const)('%s: light, on its chin, alike left and right', (size, most) => {
    const g = skullGeo(size, 1);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(g.attributes.position!.count / 3).toBeLessThanOrEqual(most);
    expect(b.min.y).toBeGreaterThan(-0.05);
    expect(b.max.y).toBeLessThan(2.1);
    expect(b.min.x + b.max.x).toBeCloseTo(0, 1);
  });
});
