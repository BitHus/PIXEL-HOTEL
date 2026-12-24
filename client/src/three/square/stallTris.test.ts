// MARKET M0 / M2 (vault 'Markt opnieuw' 10): the triangle measure per stall, as the game draws them (after the bake). Prints one table and
// holds the caps: the eleven stalls of 24 Dec together never cost more than the eleven they replaced (13,008).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { STALLS } from '@pixel-hotel/shared';
import { bake, bakeHide } from './squareBake.ts';
import { buildStall, STALL_MODELS } from './stallModels3d.ts';

const tris = (build: (t: THREE.Object3D) => void): number => {
  const g = new THREE.Group();
  build(g);
  const b = bake(bakeHide(g, 'down')); // as stalls3d.ts bakes them
  return [b.solid, b.glow].reduce((n, geo) => n + (geo ? geo.getAttribute('position').count / 3 : 0), 0);
};
const STALL_CAP = 1_620;
const ALL_CAP = 13_008;

describe('market: triangles per stall', () => {
  it('prints the table and holds the caps', () => {
    const rows = Object.fromEntries(STALLS.map((s) => [s.id, tris((t) => buildStall(t, s.id))]));
    const sum = Object.values(rows).reduce((a, b) => a + b, 0);
    console.info('stall tris', JSON.stringify({ ...rows, SUM: sum }));
    for (const s of STALLS) expect(rows[s.id], s.id).toBeLessThanOrEqual(STALL_CAP);
    expect(sum).toBeLessThanOrEqual(ALL_CAP);
  });

  it('snow is a rim on every roof, at most 40 triangles', () => {
    for (const s of STALLS) {
      const n = tris((t) => STALL_MODELS[s.id].snow(t));
      expect(n, s.id).toBeGreaterThan(0);
      expect(n, s.id).toBeLessThanOrEqual(40);
    }
  });

  it('only lanterns and the forge glow (owner 24 Dec: no yellow glow)', () => {
    const lit = new Set<string>();
    for (const s of STALLS) {
      const g = new THREE.Group();
      buildStall(g, s.id);
      g.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && m.emissiveIntensity > 0.2 && m.emissive.r + m.emissive.g + m.emissive.b > 0.05) lit.add(`${s.id === 'square_anvil' ? 'forge' : 'stall'} #${m.emissive.getHexString()}`);
      });
    }
    expect([...lit].filter((x) => x.startsWith('stall'))).toEqual(['stall #ffe6b8']);
  });
});
