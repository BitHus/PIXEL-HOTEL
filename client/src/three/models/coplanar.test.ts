// COPLANAR CAPS: no furniture model has two differently coloured faces in one plane (they z-fight: the "glitching barrel tops").
import { getFurnitureType } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { coplanarHits } from './coplanar.ts';

function sizeOf(id: string): [number, number] {
  try {
    const t = getFurnitureType(id);
    return [t.w, t.d];
  } catch {
    return [32, 32];
  }
}

describe('no z-fighting faces in furniture models', () => {
  it('scan every hand-made model', () => {
    const bad: string[] = [];
    for (const id of Object.keys(HAND_MADE)) {
      const [w, d] = sizeOf(id);
      for (const h of coplanarHits(furnitureModel(id, w, d))) bad.push(`${id}: ${h.a} / ${h.b} @ ${h.plane}`);
    }
    if (bad.length) console.log(bad.join('\n'));
    expect(bad.length).toBe(0);
  }, 120000);
});

describe('no z-fighting faces in crypt props and chests', () => {
  it('scan every crypt prop look and both chests', async () => {
    const { buildProp, buildChest } = await import('../crypt/cryptModels.ts');
    const THREE = await import('three');
    const looks = ['gate', 'barrel', 'crate', 'shelf', 'statue', 'brazier', 'sarcophagus', 'fountain', 'pillar', 'candles', 'bones', 'rubble', 'web', 'banner', 'fungus', 'campfire', 'door', 'stone'] as const;
    const bad: string[] = [];
    for (const look of looks) {
      const g = new THREE.Group();
      buildProp(g, look, 3);
      for (const h of coplanarHits(g)) bad.push(`${look}: ${h.a} / ${h.b} @ ${h.plane}`);
    }
    for (const kind of ['wooden', 'golden'] as const) for (const h of coplanarHits(buildChest(kind))) bad.push(`chest ${kind}: ${h.a} / ${h.b} @ ${h.plane}`);
    if (bad.length) console.log(bad.join('\n'));
    expect(bad.length).toBe(0);
  });
});
