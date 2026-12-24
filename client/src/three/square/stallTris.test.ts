// MARKET M0 / M2 (vault 'Markt opnieuw' 10): the triangle measure per stall, as the game draws them (after the bake). Prints one table and
// holds the caps: the eleven stalls of 24 Dec together never cost more than the eleven they replaced (13,008).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { STALLS } from '@pixel-hotel/shared';
import { bake, bakeHide } from './squareBake.ts';
import { bakeStall } from './stallBake.ts';
import { FIRE, flicker, inFire } from './stallMarks.ts';
import { buildStall, STALL_MODELS } from './stallModels3d.ts';

const tally = (b: { solid: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null }): number => [b.solid, b.glow].reduce((n, geo) => n + (geo ? geo.getAttribute('position').count / 3 : 0), 0);
const tris = (build: (t: THREE.Object3D) => void): number => {
  const g = new THREE.Group();
  build(g);
  return tally(bake(bakeHide(g, 'down')));
};
const STALL_CAP = 1_620;
const ALL_CAP = 13_008;

describe('market: triangles per stall', () => {
  it('prints the table and holds the caps', () => {
    const rows = Object.fromEntries(STALLS.map((s) => [s.id, tally(bakeStall(s.id))]));
    const sum = Object.values(rows).reduce((a, b) => a + b, 0);
    console.info('stall tris', JSON.stringify({ ...rows, SUM: sum }));
    for (const s of STALLS) expect(rows[s.id], s.id).toBeLessThanOrEqual(STALL_CAP);
    expect(sum).toBeLessThanOrEqual(ALL_CAP);
  });

  it('the list of unseen triangles fits every model (else run e2e/tools/stall-alone.mjs <port> --hidden)', () => {
    for (const s of STALLS) {
      const b = bakeStall(s.id);
      expect(b.fresh, s.id).toBe(true);
      // Snow comes on top of the same stall and is never dropped.
      expect(tally(bakeStall(s.id, true)) - tally(b), s.id).toBe(tris((t) => STALL_MODELS[s.id].snow(t)));
    }
  });

  it('the forge fire dances on its coals and only there', () => {
    expect(inFire(FIRE.x, FIRE.y + 0.2, FIRE.z)).toBe(true);
    expect(inFire(3.2, 1.7, 1.53)).toBe(false); // the lantern
    expect(flicker(0, 0.3, 5)).toBe(0);
    for (let t = 0; t < 3; t += 0.05) expect(Math.abs(flicker(0.35, FIRE.x, t) - 0.35)).toBeLessThan(0.1);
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
