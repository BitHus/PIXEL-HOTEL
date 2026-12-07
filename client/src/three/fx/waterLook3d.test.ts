import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { isWaterCell, LAKE_COLS, LAKE_ROWS } from '@pixel-hotel/shared';
import { createWaterLook, tagWater, WATER_LOOK_GLSL, WATER_TONES, waterBlob, type WaterSite } from './waterLook3d.ts';
import { lakeDepthAt, lakeWaterGeometry } from '../outdoors/lakeScene.ts';
import { farmPondSpot, nearFarmPond } from '../outdoors/farmPond3d.ts';

const site: WaterSite = { key: 'test', vDecl: 'attribute float aX;', vBody: 'float q = aX;', fDecl: 'uniform float uQ;', fBody: 'wShore = 0.5;' };

/** A stand-in for three's shader at onBeforeCompile: the chunks the water look hooks into. */
function fakeShader(): THREE.WebGLProgramParametersWithUniforms {
  return {
    uniforms: {},
    vertexShader: 'a\n#include <common>\nb\n#include <begin_vertex>\nc',
    fragmentShader: 'a\n#include <common>\nb\n#include <color_fragment>\nc\n#include <emissivemap_fragment>\nd',
  } as unknown as THREE.WebGLProgramParametersWithUniforms;
}

describe('WT1 one water look', () => {
  it('hooks every chunk once, carries the site, and adds the glow to the emission', () => {
    const w = createWaterLook(site, { calm: false });
    const sh = fakeShader();
    w.material.onBeforeCompile(sh, undefined as unknown as THREE.WebGLRenderer);
    expect(sh.vertexShader).toContain('attribute float aX;');
    expect(sh.vertexShader).toContain('float q = aX;');
    expect(sh.vertexShader).toContain('instanceMatrix * wp4');
    expect(sh.fragmentShader).toContain('uniform float uQ;');
    expect(sh.fragmentShader).toContain('wShore = 0.5;');
    expect(sh.fragmentShader).toContain(WATER_LOOK_GLSL);
    expect(sh.fragmentShader).toContain('totalEmissiveRadiance += wGlow;');
    for (const k of ['uTime', 'uLive', 'uNight', 'uShallow', 'uDeep', 'uGlint', 'uAlpha', 'uFoamW', 'uAmp']) expect(sh.uniforms[k]).toBeDefined();
    // No second render pass, no texture: one transparent material that never writes depth (no sorting fights between water layers).
    expect(w.material.transparent).toBe(true);
    expect(w.material.depthWrite).toBe(false);
    expect(w.material.map).toBeNull();
    w.dispose();
  });

  it('two sites never share a shader program; calm stops the clock; night is scaled by the tone', () => {
    const a = createWaterLook({ ...site, key: 'a' });
    const b = createWaterLook({ ...site, key: 'b' }, { tone: 'crypt' });
    expect(a.material.customProgramCacheKey()).not.toBe(b.material.customProgramCacheKey());
    const sh = fakeShader();
    a.material.onBeforeCompile(sh, undefined as unknown as THREE.WebGLRenderer);
    a.setCalm(true);
    expect(sh.uniforms.uLive!.value).toBe(0);
    a.setCalm(false);
    expect(sh.uniforms.uLive!.value).toBe(1);
    a.setNight(true);
    expect(sh.uniforms.uNight!.value).toBe(1);
    a.setNight(0.4);
    expect(sh.uniforms.uNight!.value).toBeCloseTo(0.4);
    const sb = fakeShader();
    b.material.onBeforeCompile(sb, undefined as unknown as THREE.WebGLRenderer);
    b.setNight(true);
    expect(sb.uniforms.uNight!.value).toBe(WATER_TONES.crypt.nightK);
    a.dispose();
    b.dispose();
  });

  it('a blob is a fan whose middle carries its distance to the rim; tagWater marks a mesh', () => {
    const b = waterBlob(2, 0.1, 3, 1.5, 1, 14, 0.3, 2);
    expect(b.pos.length).toBe(15 * 3);
    expect(b.idx.length).toBe(14 * 3);
    expect(b.shore[0]).toBe(1);
    expect(b.shore.slice(1).every((v) => v === 0)).toBe(true);
    for (let i = 3; i < b.pos.length; i += 3) expect(Math.hypot(b.pos[i]! - 2, b.pos[i + 2]! - 3)).toBeLessThanOrEqual(1.5 + 1e-9);
    expect(tagWater(new THREE.Object3D()).userData.water).toBe(true);
  });

  it('the lakeside water covers every water cell, knows its depth, and stays small', () => {
    const geo = lakeWaterGeometry();
    const pos = geo.getAttribute('position');
    const depth = geo.getAttribute('aDepth');
    expect(depth.count).toBe(pos.count);
    let water = 0;
    for (let r = 0; r < LAKE_ROWS; r++) for (let c = 0; c < LAKE_COLS; c++) if (isWaterCell(c, r)) water++;
    // At least one 2 x 2 quad set per water cell, under 2,000 triangles in all.
    expect(geo.index!.count / 3).toBeGreaterThanOrEqual(water * 8);
    expect(geo.index!.count / 3).toBeLessThan(2000);
    // The middle of the pond is deeper than its rim.
    let deepest = 0;
    for (let i = 0; i < depth.count; i++) deepest = Math.max(deepest, depth.getX(i));
    expect(deepest).toBeGreaterThan(0.2);
    expect(lakeDepthAt(0, 0)).toBeLessThan(0);
  });

  it('the farm pond lies on the island outside the field; scenery keeps out of it', () => {
    const w = 12;
    const h = 10;
    const p = farmPondSpot(w, h);
    expect(p.x + p.rx).toBeLessThan(0);
    expect(nearFarmPond(w, h, p.x, p.z)).toBe(true);
    expect(nearFarmPond(w, h, w / 2, h / 2)).toBe(false);
    // Inside the island (outdoorKit islandAround: radius = half diagonal + 4).
    expect(Math.hypot(p.x - p.rx - w / 2, p.z - h / 2)).toBeLessThan(Math.hypot(w / 2, h / 2) + 4);
  });
});
