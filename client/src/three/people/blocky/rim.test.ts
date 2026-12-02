import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BLOCKY_MATS } from './rim.ts';

/** Runs the material's shader patch on a stub fragment shader with the three markers it hooks into. */
function patched(m: THREE.Material): string {
  const sh = { uniforms: {}, vertexShader: '', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <opaque_fragment>' };
  m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
  return sh.fragmentShader;
}

describe('people rim shader', () => {
  it('RUN 3D-5 #13: dims near-white albedo after the vertex colours, so a white hood shows its shading', () => {
    const f = patched(BLOCKY_MATS.matte);
    const at = f.indexOf('smoothstep(0.55, 0.9, min(min(diffuseColor.r');
    expect(at).toBeGreaterThan(f.indexOf('#include <color_fragment>'));
    expect(at).toBeLessThan(f.indexOf('#include <opaque_fragment>'));
  });
  it('RUN 3D-5 #14: lifts every person a little (warm fill on their own colours) before the output', () => {
    const f = patched(BLOCKY_MATS.metal);
    expect(f).toMatch(/outgoingLight \+= diffuseColor\.rgb \* vec3\(1\.0, 0\.86, 0\.7\) \* 0\.12;\n#include <opaque_fragment>/);
  });
  it('glow parts stay unlit (no patch)', () => {
    expect(BLOCKY_MATS.glow.onBeforeCompile.toString()).not.toContain('rimColor');
  });
});
