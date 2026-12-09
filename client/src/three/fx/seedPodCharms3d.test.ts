import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SEED_POD_ICONS } from './iconBakeList.ts';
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
    expect(seedRankMarks('ultra_rare').glints).toContain('gold');
    expect(seedRankMarks('legendary')).toMatchObject({ halo: true, goldLeaves: true });
    expect(seedRankMarks('legendary').glow).toBeGreaterThan(0);
    const n = (r: 'common' | 'rare' | 'ultra_rare' | 'legendary'): number => seedParts('stone_seed', r).length;
    expect(n('rare')).toBeGreaterThan(n('common'));
    expect(n('ultra_rare')).toBeGreaterThan(n('rare'));
    expect(n('legendary')).toBeGreaterThan(n('ultra_rare'));
  });
});
