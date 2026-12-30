import * as THREE from 'three';
import { expect, it } from 'vitest';
import { fishShine } from './fishShine.ts';

it.each(['rare', 'ultra_rare', 'legendary', 'rainbow', 'stars'] as const)('uses increasing smoothstep edges for %s shine', (rank) => {
  const mat = fishShine(new THREE.MeshStandardMaterial(), rank);
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  } as THREE.WebGLProgramParametersWithUniforms;
  mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  const edges = [...shader.fragmentShader.matchAll(/smoothstep\(\s*([\d.]+),\s*([\d.]+),/g)];
  expect(edges.length).toBeGreaterThanOrEqual(rank === 'ultra_rare' || rank === 'legendary' ? 3 : 1);
  for (const [, low, high] of edges) expect(Number(low)).toBeLessThan(Number(high));
});
