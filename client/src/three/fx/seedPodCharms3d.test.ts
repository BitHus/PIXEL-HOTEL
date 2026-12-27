import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SEED_POD_ICONS } from './iconBakeList.ts';
import { OTHER, seedGeometry, seedSkin } from './seedSkin3d.ts';
import { seedKind, seedParts, seedPodModel, seedRankMarks } from './seedPodCharms3d.ts';

const seeds = SEED_POD_ICONS.filter((id) => seedKind(id) !== 'sapling');

describe('seed pips 9 Dec (owner: one really good seed, different colours and patterns)', () => {
  it('every block / splice seed builds the same pip with a patterned body', () => {
    for (const id of seeds) {
      const g = seedPodModel(id);
      expect(g, id).not.toBeNull();
      const body = g!.getObjectByName('pipBody') as THREE.Mesh | undefined;
      expect(body, id).toBeDefined();
      expect((body!.material as THREE.MeshPhysicalMaterial).map, id).toBeTruthy();
    }
  });
  it('rarer seeds look rarer: sheen, twinkle, radiant; more parts each step', () => {
    expect(seedRankMarks('common')).toMatchObject({ glints: [], sheen: false, halo: false });
    expect(seedRankMarks('rare')).toMatchObject({ sheen: true, collar: false });
    expect(seedRankMarks('ultra_rare')).toMatchObject({ collar: true, goldLeaves: true, halo: false }); // 27 Dec: golden leaves, no gold glint
    expect(seedRankMarks('legendary')).toMatchObject({ halo: true, goldLeaves: true });
    expect(seedRankMarks('legendary').glow).toBeGreaterThan(0);
    const n = (r: 'common' | 'rare' | 'ultra_rare' | 'legendary'): number => seedParts('stone_seed', r).length;
    expect(n('rare')).toBeGreaterThan(n('common'));
    expect(n('ultra_rare')).toBeGreaterThan(n('rare'));
    expect(n('legendary')).toBeGreaterThan(n('ultra_rare'));
  });
  it('27 Dec: every seed is made of its own thing: a shape for stairs, slabs and posts, a line in OTHER for what is no block', () => {
    for (const id of seeds) {
      const kind = seedKind(id), grown = id.replace(/_seed$/, '');
      if (kind !== 'block') expect(OTHER[grown], id).toBeDefined();
      else if (/_(stairs|slab|post)$/.test(grown)) expect(grown.endsWith(seedSkin(grown, true).form!), id).toBe(true);
    }
    const looks = seeds.map((id) => JSON.stringify(seedSkin(id.replace(/_seed$/, ''), seedKind(id) === 'block')));
    expect(new Set(looks).size).toBe(looks.length);
  });
  it('the seed bodies are closed shapes of the seed size', () => {
    for (const f of ['egg', 'cut', 'stairs', 'slab', 'post'] as const) {
      const g = seedGeometry(f);
      g.computeBoundingBox();
      const s = g.boundingBox!.getSize(new THREE.Vector3());
      expect(Math.max(s.x, s.y), f).toBeGreaterThan(0.9);
      expect(Math.max(s.x, s.y), f).toBeLessThan(1.3);
      expect([...(g.getAttribute('position').array as Float32Array)].every(Number.isFinite), f).toBe(true);
    }
  });
});
