import { createNewPlayer, toSaveText } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { formatStats, percentile } from './debugStats3d.ts';
import { importProblem } from './saveFile3d.ts';

describe('importProblem', () => {
  it('accepts a real save and refuses junk', () => {
    expect(importProblem(toSaveText(createNewPlayer(undefined, 1000), 1000))).toBeNull();
    expect(importProblem('not json')).toMatch(/not a save/);
    expect(importProblem('{"a":1}')).toMatch(/not a PocketBarrel save/);
    expect(importProblem('{"version":99999,"state":{}}')).toMatch(/newer/);
  });
});

describe('debug stats maths', () => {
  it('percentiles and text', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(v, 50)).toBe(51);
    expect(percentile(v, 99)).toBe(100);
    expect(percentile([], 50)).toBe(0);
    expect(formatStats({ calls: 1, triangles: 2, programs: 3, geometries: 4, textures: 5, p50: 16.7, p99: 33, heapMB: null })).toContain('heap n/a');
  });
});
