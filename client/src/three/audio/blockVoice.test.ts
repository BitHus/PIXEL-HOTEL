import { describe, expect, it } from 'vitest';
import blocks from '../../../../shared/data/blocks.json';
import { BASE, blockMaterial, blockVoice, progressPitch, variation, type BlockMaterial } from './blockVoice.ts';

const flat = { pitch: 1, vol: 1 };
const noteHz = (m: BlockMaterial, p: number): number => {
  const t = blockVoice(m, 'hit', p, flat)[0]!;
  return t.t === 'tone' ? t.f0 : 0;
};
const loudest = (parts: ReturnType<typeof blockVoice>): number => Math.max(...parts.map((p) => p.g));

describe('block voices', () => {
  it('every material is used by a block and has a voice', () => {
    const seen = new Set<BlockMaterial>();
    for (const b of blocks as { id: string }[]) seen.add(blockMaterial(b.id));
    for (const m of ['wood', 'stone', 'soil', 'sand', 'glass', 'leaf', 'metal'] as const) {
      expect(BASE[m]).toBeDefined();
      expect(seen.has(m), m).toBe(true);
    }
  });
  it('picks the material by block', () => {
    expect(blockMaterial('planks')).toBe('wood');
    expect(blockMaterial('dirt')).toBe('soil');
    expect(blockMaterial('glass')).toBe('glass');
    expect(blockMaterial('unknown_thing')).toBe('stone');
  });
  it('hit pitch rises with progress, clamped', () => {
    expect(progressPitch(0)).toBe(1);
    expect(progressPitch(2)).toBeCloseTo(1.6);
    for (const m of Object.keys(BASE) as BlockMaterial[]) {
      expect(noteHz(m, 0.5)).toBeGreaterThan(noteHz(m, 0.1));
      expect(noteHz(m, 1)).toBeGreaterThan(noteHz(m, 0.5));
    }
  });
  it('variation stays within 5%', () => {
    for (const r of [0, 0.5, 0.999]) {
      const v = variation(() => r);
      expect(v.pitch).toBeGreaterThanOrEqual(0.95);
      expect(v.pitch).toBeLessThanOrEqual(1.05);
      expect(v.vol).toBeGreaterThanOrEqual(0.95);
      expect(v.vol).toBeLessThanOrEqual(1.05);
    }
  });
  it('quiet repeats are quieter; the tick is very soft; the thock is softer than a break', () => {
    expect(loudest(blockVoice('stone', 'hit', 0.5, flat, true))).toBeLessThan(loudest(blockVoice('stone', 'hit', 0.5, flat)));
    expect(loudest(blockVoice('stone', 'tick', 0, flat))).toBeLessThan(0.05);
    expect(loudest(blockVoice('wood', 'place', 0, flat))).toBeLessThan(0.2);
  });
});
