// REALM WATER 3D: every water refusal has friendly words; the bucket is its own tool kind (never a block or a punch).
import { describe, expect, it } from 'vitest';
import { BUCKET_TOOL, WATER_REFUSALS } from './realmWater3d.ts';
import { toolKind } from './realmInput3d.ts';

describe('realm water play', () => {
  it('says something friendly for every water problem the rules can give', () => {
    for (const p of ['leaks', 'holds_water', 'scoop_top', 'too_deep', 'water_cap', 'body_cap', 'no_water', 'no_bucket', 'bucket_empty', 'bucket_full', 'too_small', 'reach', 'taken', 'tree', 'protected']) {
      expect(WATER_REFUSALS[p], p).toBeTruthy();
      expect(WATER_REFUSALS[p]).not.toMatch(/_/); // never an id
    }
    expect(WATER_REFUSALS.cooldown).toBe('');
  });

  it('the bucket is a tool of its own', () => {
    expect(toolKind(BUCKET_TOOL)).toBe('bucket');
    expect(toolKind(null)).toBe('fist');
    expect(toolKind('stone')).toBe('block');
  });
});
