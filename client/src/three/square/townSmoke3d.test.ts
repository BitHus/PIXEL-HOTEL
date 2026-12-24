import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TAVERN_SMOKE_SCALE, TOWN, townFacades } from '@pixel-hotel/shared';
import { chimneyTop, facadeBox, townChimneys } from './townHouses3d.ts';
import { createTownSmoke, plumeRise, SMOKE_DRIFT, SMOKE_HEIGHT, SMOKE_PUFFS, SMOKE_RISE_S, smokePhase, smokePuff, smokeStillPhase } from './townSmoke3d.ts';

describe('TM2 chimney smoke (pure step)', () => {
  it('a puff starts and ends at size 0, rises all the way and drifts with the wind', () => {
    expect(smokePuff(0).s).toBe(0);
    expect(smokePuff(1).s).toBe(0);
    expect(smokePuff(0.5).s).toBeGreaterThan(0.15);
    expect(smokePuff(1).y).toBeCloseTo(0.08 + SMOKE_HEIGHT, 6);
    expect(smokePuff(1).x).toBeGreaterThan(SMOKE_DRIFT * 0.8);
    let y = -1;
    for (let u = 0; u <= 1.0001; u += 0.05) {
      const p = smokePuff(u);
      expect(p.y).toBeGreaterThan(y);
      expect(p.s).toBeLessThan(0.4);
      y = p.y;
    }
    expect(smokePuff(-3)).toEqual(smokePuff(0));
    expect(smokePuff(7)).toEqual(smokePuff(1));
  });

  it('the phase wraps in 0..1, loops every rise, and the puffs of one chimney are evenly out of step', () => {
    for (let t = 0; t < 30; t += 0.7) {
      const u = smokePhase(3, 1, t);
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThan(1);
      expect(smokePhase(3, 1, t + SMOKE_RISE_S)).toBeCloseTo(u, 6);
    }
    const us = [0, 1, 2].map((k) => smokePhase(0, k, 2)).sort();
    expect(us[1]! - us[0]!).toBeCloseTo(1 / SMOKE_PUFFS, 6);
    expect(smokePhase(0, 0, 1)).not.toBeCloseTo(smokePhase(1, 0, 1), 3);
  });

  it('the frozen plume (reduced motion) shows every puff', () => {
    for (let i = 0; i < 8; i++) for (let k = 0; k < SMOKE_PUFFS; k++) expect(smokePuff(smokeStillPhase(i, k)).s, `${i}/${k}`).toBeGreaterThan(0.1);
  });
});

describe('TM2 chimney smoke (one instanced mesh)', () => {
  it('one mesh for all chimneys: 3 puffs each, 12 triangles a puff, no shadows, every puff starts above its chimney', () => {
    const chimneys = townChimneys();
    expect(chimneys.length).toBe(townFacades().filter((l) => l.chimney).length);
    const smoke = createTownSmoke(chimneys);
    expect(smoke.mesh.isInstancedMesh).toBe(true);
    expect(smoke.mesh.count).toBe(chimneys.length * SMOKE_PUFFS);
    expect(smoke.mesh.geometry.getAttribute('position').count / 3).toBe(12);
    expect(smoke.mesh.castShadow).toBe(false);
    smoke.update(12.3);
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    chimneys.forEach((c, i) => {
      for (let k = 0; k < SMOKE_PUFFS; k++) {
        smoke.mesh.getMatrixAt(i * SMOKE_PUFFS + k, m);
        p.setFromMatrixPosition(m);
        expect(p.y).toBeGreaterThan(c.y);
        expect(p.y).toBeLessThan(c.y + (SMOKE_HEIGHT + 0.2) * plumeRise(c.s));
        expect(Math.hypot(p.x - c.x, p.z - c.z)).toBeLessThan(SMOKE_DRIFT * 1.3 * plumeRise(c.s));
      }
    });
  });

  it("SQ5: the tavern's plume is bigger than a house's (puff size and rise), the others keep size 1", () => {
    const chimneys = townChimneys();
    const big = chimneys.filter((c) => (c.s ?? 1) > 1);
    expect(big.length).toBe(1);
    expect(big[0]!.s).toBe(TAVERN_SMOKE_SCALE);
    expect(plumeRise(1)).toBe(1);
    expect(plumeRise(TAVERN_SMOKE_SCALE)).toBeGreaterThan(1.2);
    expect(plumeRise(9)).toBe(1.4);
  });

  it('every chimney stands on its own roof, above the eaves', () => {
    TOWN.buildings.forEach((b) => {
      const f = facadeBox(b);
      const c = chimneyTop(b);
      expect(Math.abs(c.x - f.x)).toBeLessThan(f.w / 2);
      expect(Math.abs(c.z - f.z)).toBeLessThan(f.d / 2);
      expect(c.y).toBeGreaterThan(f.wallH + 0.5);
      expect(f.ridgeY).toBeGreaterThan(f.wallH + 0.8);
    });
  });
});
